import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

/**
 * GET - Tüm kullanıcıları ve mağaza bilgilerini listele
 */
export async function GET() {
  try {
    const supabase = await createClient()

    // Get all user-store relationships
    const { data: userStores, error: userStoresError } = await supabase
      .from('user_stores')
      .select(`
        user_id,
        role,
        store:stores(id, name)
      `)

    if (userStoresError) throw userStoresError

    // Group by user_id
    const userStoresMap = new Map<string, Array<{ store_id: string; store_name: string; role: string }>>()

    userStores?.forEach((us: any) => {
      if (!userStoresMap.has(us.user_id)) {
        userStoresMap.set(us.user_id, [])
      }
      userStoresMap.get(us.user_id)!.push({
        store_id: us.store.id,
        store_name: us.store.name,
        role: us.role
      })
    })

    // Get users from auth
    let users: any[] = []

    if (supabaseServiceKey) {
      // Use service role to list all users
      const adminClient = createAdminClient(supabaseUrl, supabaseServiceKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      })

      const { data: { users: authUsers }, error: authError } = await adminClient.auth.admin.listUsers()

      if (authError) throw authError
      users = authUsers || []
    } else {
      // Fallback: Return empty users array with warning
      console.warn('SUPABASE_SERVICE_ROLE_KEY not configured')
    }

    // Combine user data with stores
    const usersWithStores = users.map((user: any) => ({
      id: user.id,
      email: user.email,
      user_metadata: user.user_metadata,
      created_at: user.created_at,
      stores: userStoresMap.get(user.id) || []
    }))

    return NextResponse.json({
      success: true,
      users: usersWithStores,
    })
  } catch (error) {
    console.error('Users fetch error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Kullanıcılar yüklenemedi',
        details: error instanceof Error ? error.message : 'Bilinmeyen hata',
      },
      { status: 500 }
    )
  }
}

/**
 * POST - Yeni kullanıcı oluştur ve mağazalara ata
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()
    const { email, password, full_name, selectedStores, role } = body

    // Validation
    if (!email || !password || !full_name) {
      return NextResponse.json(
        {
          success: false,
          error: 'E-posta, şifre ve ad soyad gerekli',
        },
        { status: 400 }
      )
    }

    if (!selectedStores || selectedStores.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'En az bir mağaza seçilmeli',
        },
        { status: 400 }
      )
    }

    if (!['admin', 'manager', 'viewer'].includes(role)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Geçersiz rol',
        },
        { status: 400 }
      )
    }

    // Create user with admin client if available
    let userId: string

    if (supabaseServiceKey) {
      const adminClient = createAdminClient(supabaseUrl, supabaseServiceKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      })

      const { data, error } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name
        }
      })

      if (error) throw error
      if (!data.user) throw new Error('User creation failed')

      userId = data.user.id
    } else {
      // Fallback to regular signup (not recommended for admin operations)
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name
          }
        }
      })

      if (error) throw error
      if (!data.user) throw new Error('User creation failed')

      userId = data.user.id
    }

    // Assign stores to user
    const userStoresData = selectedStores.map((storeId: string) => ({
      user_id: userId,
      store_id: storeId,
      role: role
    }))

    const { error: userStoresError } = await supabase
      .from('user_stores')
      .insert(userStoresData)

    if (userStoresError) {
      console.error('User stores assignment error:', userStoresError)
      // User created but store assignment failed
      return NextResponse.json(
        {
          success: false,
          error: 'Kullanıcı oluşturuldu ancak mağaza ataması başarısız oldu',
          details: userStoresError.message,
        },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      userId,
      message: 'Kullanıcı başarıyla oluşturuldu ve mağazalara atandı',
    })
  } catch (error) {
    console.error('User creation error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Kullanıcı oluşturulamadı',
        details: error instanceof Error ? error.message : 'Bilinmeyen hata',
      },
      { status: 500 }
    )
  }
}
