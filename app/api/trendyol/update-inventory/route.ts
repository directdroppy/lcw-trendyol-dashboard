import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getStoreIdFromRequest, validateStoreId } from '@/lib/store-helpers'

interface TrendyolInventoryUpdate {
  barcode: string
  quantity: number
  salePrice: number
  listPrice: number
}

/**
 * Trendyol'da stok ve fiyat güncelleme endpoint'i
 * Mevcut ürünlerin stok ve fiyatlarını günceller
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
    const { urunIds } = body

    if (!urunIds || !Array.isArray(urunIds) || urunIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Ürün ID listesi gerekli' },
        { status: 400 }
      )
    }

    // Credentials'ları al (store bazlı)
    const { data: credentials } = await supabase
      .from('trendyol_credentials')
      .select('*')
      .eq('is_active', true)
      .eq('store_id', storeId!)
      .single()

    if (!credentials) {
      return NextResponse.json(
        { success: false, error: 'Trendyol credentials bulunamadı' },
        { status: 400 }
      )
    }

    // Ürünleri ve mapping bilgilerini getir (store bazlı)
    // Mapping tablosu mağaza özel, ürünler paylaşımlı havuzda
    const { data: mappings, error: mappingError } = await supabase
      .from('trendyol_product_mapping')
      .select('*, urunler!inner(*)')
      .in('urun_id', urunIds)
      .eq('store_id', storeId!) // Mapping store özel

    if (mappingError || !mappings || mappings.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Trendyol\'a yüklenmiş ürün bulunamadı' },
        { status: 400 }
      )
    }

    // Fiyat aralıklarını al (store bazlı)
    const { data: fiyatAraliklari } = await supabase
      .from('fiyat_araliklari')
      .select('*')
      .eq('aktif', true)
      .eq('store_id', storeId!)
      .order('min_fiyat')

    // Güncelleme payload'ını oluştur
    const inventoryUpdates: TrendyolInventoryUpdate[] = []

    for (const mapping of mappings) {
      const urun = mapping.urunler

      if (!urun || !urun.lcw_fiyat) {
        console.warn(`Ürün ${mapping.lcw_urun_kodu} için fiyat bilgisi yok, atlanıyor`)
        continue
      }

      // Fiyat hesapla
      const aralik = fiyatAraliklari?.find(
        (a: any) => a.min_fiyat <= urun.lcw_fiyat && (a.max_fiyat === null || a.max_fiyat > urun.lcw_fiyat)
      )

      const kdvOrani = aralik ? Number(aralik.kdv_orani) * 100 : 20
      const karMarji = aralik ? Number(aralik.kar_marji) * 100 : 25
      const komisyonOrani = aralik ? Number(aralik.komisyon_orani) * 100 : 16

      const listeFiyati = urun.lcw_fiyat + (urun.lcw_fiyat * kdvOrani) / 100
      const komisyonTutari = (listeFiyati * komisyonOrani) / 100
      const hedefKar = (listeFiyati * karMarji) / 100
      const satisFiyati = Math.ceil(listeFiyati + komisyonTutari + hedefKar)

      // Stok hesapla
      const stok = urun.bedenler_stok
        ? Object.values(urun.bedenler_stok).reduce((total: number, beden: any) => {
            return total + (beden.stok || beden.toplam_stok || 0)
          }, 0)
        : 0

      // Stokta yoksa quantity 0 gönder
      const quantity = urun.stokta_var && stok > 0 ? stok : 0

      inventoryUpdates.push({
        barcode: mapping.trendyol_barcode,
        quantity,
        salePrice: satisFiyati,
        listPrice: satisFiyati
      })
    }

    if (inventoryUpdates.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Güncellenebilir ürün bulunamadı' },
        { status: 400 }
      )
    }

    // Trendyol API'ye gönder
    const auth = Buffer.from(`${credentials.api_key}:${credentials.api_secret}`).toString('base64')

    const response = await fetch(
      `https://api.trendyol.com/integration/inventory/sellers/${credentials.supplier_id}/products/price-and-inventory`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json',
          'User-Agent': 'LCW-Trendyol-Dashboard/1.0'
        },
        body: JSON.stringify({ items: inventoryUpdates })
      }
    )

    const responseText = await response.text()
    let responseData

    try {
      responseData = JSON.parse(responseText)
    } catch {
      responseData = { raw: responseText }
    }

    // Mapping tablosunu güncelle
    if (response.ok) {
      for (const mapping of mappings) {
        await supabase
          .from('trendyol_product_mapping')
          .update({ last_sync_at: new Date().toISOString() })
          .eq('id', mapping.id)
      }
    }

    if (!response.ok) {
      return NextResponse.json({
        success: false,
        error: 'Trendyol API hatası',
        details: responseData,
        statusCode: response.status
      }, { status: 200 })
    }

    return NextResponse.json({
      success: true,
      message: `${inventoryUpdates.length} ürün güncellendi`,
      updatedCount: inventoryUpdates.length,
      response: responseData
    })

  } catch (error) {
    console.error('Trendyol inventory update error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}
