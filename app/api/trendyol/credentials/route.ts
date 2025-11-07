import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getStoreIdFromRequest, validateStoreId } from '@/lib/store-helpers'

/**
 * GET - Mağazanın Trendyol credentials'larını getir
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient()

    // Store ID validation
    const storeId = getStoreIdFromRequest(request)
    const validation = validateStoreId(storeId)

    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
    }

    // Bu mağazanın credentials'larını getir
    const { data: credentials, error } = await supabase
      .from('trendyol_credentials')
      .select('*')
      .eq('store_id', storeId!)
      .eq('is_active', true)
      .maybeSingle()

    if (error) {
      console.error('Credentials fetch error:', error)
      return NextResponse.json(
        { success: false, error: 'Credentials alınamadı' },
        { status: 500 }
      )
    }

    // Hiç credentials yoksa null döndür
    if (!credentials) {
      return NextResponse.json({
        success: true,
        credentials: null,
        message: 'Bu mağaza için henüz API bilgileri kaydedilmemiş'
      })
    }

    // Credentials var, güvenli şekilde döndür
    return NextResponse.json({
      success: true,
      credentials: {
        id: credentials.id,
        supplier_id: credentials.supplier_id,
        api_key: credentials.api_key,
        api_secret: credentials.api_secret,
        is_active: credentials.is_active,
        store_id: credentials.store_id,
        created_at: credentials.created_at,
        updated_at: credentials.updated_at
      }
    })

  } catch (error) {
    console.error('Credentials GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Sunucu hatası' },
      { status: 500 }
    )
  }
}

/**
 * POST - Mağazanın Trendyol credentials'larını kaydet/güncelle
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient()

    // Store ID validation
    const storeId = getStoreIdFromRequest(request)
    const validation = validateStoreId(storeId)

    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
    }

    const body = await request.json()
    const { supplier_id, api_key, api_secret } = body

    // Validasyon
    if (!supplier_id || !api_key || !api_secret) {
      return NextResponse.json(
        { success: false, error: 'Supplier ID, API Key ve API Secret zorunludur' },
        { status: 400 }
      )
    }

    // Bu mağaza için mevcut credentials var mı kontrol et
    const { data: existing } = await supabase
      .from('trendyol_credentials')
      .select('id')
      .eq('store_id', storeId!)
      .maybeSingle()

    if (existing) {
      // Güncelle
      const { data, error } = await supabase
        .from('trendyol_credentials')
        .update({
          supplier_id,
          api_key,
          api_secret,
          is_active: true,
          updated_at: new Date().toISOString()
        })
        .eq('store_id', storeId!)
        .select()
        .single()

      if (error) {
        console.error('Credentials update error:', error)
        return NextResponse.json(
          { success: false, error: 'API bilgileri güncellenemedi' },
          { status: 500 }
        )
      }

      return NextResponse.json({
        success: true,
        message: 'API bilgileri güncellendi',
        credentials: {
          id: data.id,
          supplier_id: data.supplier_id,
          store_id: data.store_id
        }
      })

    } else {
      // Yeni kayıt
      const { data, error } = await supabase
        .from('trendyol_credentials')
        .insert({
          store_id: storeId,
          supplier_id,
          api_key,
          api_secret,
          is_active: true
        })
        .select()
        .single()

      if (error) {
        console.error('Credentials insert error:', error)
        return NextResponse.json(
          { success: false, error: 'API bilgileri kaydedilemedi' },
          { status: 500 }
        )
      }

      return NextResponse.json({
        success: true,
        message: 'API bilgileri kaydedildi',
        credentials: {
          id: data.id,
          supplier_id: data.supplier_id,
          store_id: data.store_id
        }
      })
    }

  } catch (error) {
    console.error('Credentials POST error:', error)
    return NextResponse.json(
      { success: false, error: 'Sunucu hatası' },
      { status: 500 }
    )
  }
}

/**
 * DELETE - Mağazanın Trendyol credentials'larını deaktif et
 */
export async function DELETE(request: Request) {
  try {
    const supabase = await createClient()

    // Store ID validation
    const storeId = getStoreIdFromRequest(request)
    const validation = validateStoreId(storeId)

    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
    }

    // Silmek yerine is_active = false yap
    const { error } = await supabase
      .from('trendyol_credentials')
      .update({
        is_active: false,
        updated_at: new Date().toISOString()
      })
      .eq('store_id', storeId!)

    if (error) {
      console.error('Credentials delete error:', error)
      return NextResponse.json(
        { success: false, error: 'API bilgileri silinemedi' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'API bilgileri kaldırıldı'
    })

  } catch (error) {
    console.error('Credentials DELETE error:', error)
    return NextResponse.json(
      { success: false, error: 'Sunucu hatası' },
      { status: 500 }
    )
  }
}
