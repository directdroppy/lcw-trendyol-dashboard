import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getStoreIdFromRequest, validateStoreId } from '@/lib/store-helpers'

// GET - Tüm fiyat aralıklarını getir
export async function GET(request: Request) {
  try {
    const supabase = await createClient()

    // Store ID validation
    const storeId = getStoreIdFromRequest(request)
    const validation = validateStoreId(storeId)

    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('fiyat_araliklari')
      .select('*')
      .eq('store_id', storeId!)
      .order('min_fiyat', { ascending: true })

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('Fiyat aralıkları getirilemedi:', error)
    return NextResponse.json(
      { success: false, error: 'Fiyat aralıkları getirilemedi' },
      { status: 500 }
    )
  }
}

// POST - Yeni fiyat aralığı ekle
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
    const { min_fiyat, max_fiyat, kar_marji, komisyon_orani, kdv_orani, aciklama, aktif } = body

    // Validasyon
    if (min_fiyat === undefined || kar_marji === undefined) {
      return NextResponse.json(
        { success: false, error: 'Gerekli alanlar eksik' },
        { status: 400 }
      )
    }

    // Decimal formatına çevir (yüzde değerlerini)
    const { data, error } = await supabase
      .from('fiyat_araliklari')
      .insert({
        store_id: storeId,
        min_fiyat: Number(min_fiyat),
        max_fiyat: max_fiyat ? Number(max_fiyat) : null,
        kar_marji: Number(kar_marji) / 100, // %25 -> 0.25
        komisyon_orani: Number(komisyon_orani || 16) / 100,
        kdv_orani: Number(kdv_orani || 20) / 100,
        aciklama: aciklama || null,
        aktif: aktif !== false
      })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('Fiyat aralığı eklenemedi:', error)
    return NextResponse.json(
      { success: false, error: 'Fiyat aralığı eklenemedi' },
      { status: 500 }
    )
  }
}

// PUT - Fiyat aralığını güncelle
export async function PUT(request: Request) {
  try {
    const supabase = await createClient()

    // Store ID validation
    const storeId = getStoreIdFromRequest(request)
    const validation = validateStoreId(storeId)

    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
    }

    const body = await request.json()
    const { id, min_fiyat, max_fiyat, kar_marji, komisyon_orani, kdv_orani, aciklama, aktif } = body

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'ID gerekli' },
        { status: 400 }
      )
    }

    const updateData: any = {}
    if (min_fiyat !== undefined) updateData.min_fiyat = Number(min_fiyat)
    if (max_fiyat !== undefined) updateData.max_fiyat = max_fiyat ? Number(max_fiyat) : null
    if (kar_marji !== undefined) updateData.kar_marji = Number(kar_marji) / 100
    if (komisyon_orani !== undefined) updateData.komisyon_orani = Number(komisyon_orani) / 100
    if (kdv_orani !== undefined) updateData.kdv_orani = Number(kdv_orani) / 100
    if (aciklama !== undefined) updateData.aciklama = aciklama
    if (aktif !== undefined) updateData.aktif = aktif

    const { data, error } = await supabase
      .from('fiyat_araliklari')
      .update(updateData)
      .eq('id', id)
      .eq('store_id', storeId!)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('Fiyat aralığı güncellenemedi:', error)
    return NextResponse.json(
      { success: false, error: 'Fiyat aralığı güncellenemedi' },
      { status: 500 }
    )
  }
}

// DELETE - Fiyat aralığını sil
export async function DELETE(request: Request) {
  try {
    const supabase = await createClient()

    // Store ID validation
    const storeId = getStoreIdFromRequest(request)
    const validation = validateStoreId(storeId)

    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'ID gerekli' },
        { status: 400 }
      )
    }

    const { error } = await supabase
      .from('fiyat_araliklari')
      .delete()
      .eq('id', id)
      .eq('store_id', storeId!)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Fiyat aralığı silinemedi:', error)
    return NextResponse.json(
      { success: false, error: 'Fiyat aralığı silinemedi' },
      { status: 500 }
    )
  }
}
