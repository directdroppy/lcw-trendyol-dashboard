import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * GET - Tüm mağazaları listele
 */
export async function GET() {
  try {
    const supabase = await createClient()

    const { data: stores, error } = await supabase
      .from('stores')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) throw error

    return NextResponse.json({
      success: true,
      stores,
    })
  } catch (error) {
    console.error('Stores fetch error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Mağazalar yüklenemedi',
        details: error instanceof Error ? error.message : 'Bilinmeyen hata',
      },
      { status: 500 }
    )
  }
}

/**
 * POST - Yeni mağaza oluştur
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient()

    // Debug: Check user session
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    console.log('POST /api/admin/stores - User:', user?.id, 'Auth Error:', authError)

    const body = await request.json()
    const { name, slug, description, is_active } = body

    // Validation
    if (!name || !slug) {
      return NextResponse.json(
        {
          success: false,
          error: 'Mağaza adı ve slug gerekli',
        },
        { status: 400 }
      )
    }

    // Check if slug already exists
    const { data: existing } = await supabase
      .from('stores')
      .select('id')
      .eq('slug', slug)
      .single()

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          error: 'Bu slug zaten kullanılıyor',
        },
        { status: 400 }
      )
    }

    // Create store
    const { data: store, error } = await supabase
      .from('stores')
      .insert({
        name,
        slug,
        description: description || null,
        is_active: is_active !== false,
      })
      .select()
      .single()

    if (error) throw error

    // Mağazayı oluşturan kullanıcıyı otomatik olarak admin yap
    if (user && store) {
      const { error: userStoreError } = await supabase
        .from('user_stores')
        .insert({
          user_id: user.id,
          store_id: store.id,
          role: 'admin'
        })

      if (userStoreError) {
        console.error('User store assignment error:', userStoreError)
        // Mağaza oluşturuldu ama kullanıcı atanamadı - warning log
      }
    }

    return NextResponse.json({
      success: true,
      store,
    })
  } catch (error) {
    console.error('Store creation error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Mağaza oluşturulamadı',
        details: error instanceof Error ? error.message : 'Bilinmeyen hata',
      },
      { status: 500 }
    )
  }
}
