import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getStoreIdFromRequest, validateStoreId } from '@/lib/store-helpers'
import { getBrandIdForProduct } from '@/lib/trendyol-brand-helper'
import { chunkArray } from '@/lib/trendyol-helpers'

/**
 * SMART UPLOAD API - Tek Tık Yükleme
 *
 * Kullanıcı sadece ürün seçer, sistem otomatik:
 * - Marka bulur
 * - Kategori eşleştirir
 * - Barcode oluşturur
 * - Fiyat hesaplar
 * - Trendyol'a yükler
 * - Başarılıları envantere ekler
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient()

    // Store validation
    const storeId = getStoreIdFromRequest(request)
    const validation = validateStoreId(storeId)

    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
    }

    const body = await request.json()
    const { urunIds, dryRun = false } = body

    if (!urunIds || !Array.isArray(urunIds) || urunIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Ürün ID listesi gerekli' },
        { status: 400 }
      )
    }

    console.log(`🚀 Smart upload başladı: ${urunIds.length} ürün, Store: ${storeId}`)

    // 1. Store bilgilerini al
    const { data: store } = await supabase
      .from('stores')
      .select('*')
      .eq('id', storeId!)
      .single()

    if (!store || !store.prefix) {
      return NextResponse.json(
        { success: false, error: 'Mağaza bilgileri eksik (prefix bulunamadı)' },
        { status: 400 }
      )
    }

    // 2. Credentials al
    const { data: credentials } = await supabase
      .from('trendyol_credentials')
      .select('*')
      .eq('is_active', true)
      .eq('store_id', storeId!)
      .single()

    if (!credentials) {
      return NextResponse.json(
        { success: false, error: 'Trendyol API bilgileri bulunamadı' },
        { status: 400 }
      )
    }

    // 3. Fiyat aralıklarını al
    const { data: fiyatAraliklari } = await supabase
      .from('fiyat_araliklari')
      .select('*')
      .eq('aktif', true)
      .eq('store_id', storeId!)
      .order('min_fiyat')

    // 4. Ürünleri al
    const { data: urunler, error: urunError } = await supabase
      .from('urunler')
      .select('*')
      .in('id', urunIds)
      .eq('stokta_var', true)

    if (urunError || !urunler || urunler.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Ürünler bulunamadı veya stokta yok' },
        { status: 400 }
      )
    }

    console.log(`📦 ${urunler.length} ürün hazırlanıyor...`)

    // 5. Marka ID al (tüm ürünler için aynı - LC Waikiki veya generic)
    const brandInfo = await getBrandIdForProduct(
      storeId!,
      credentials.api_key,
      credentials.api_secret
    )

    console.log(`🏷️  Marka: ${brandInfo.brandName} (ID: ${brandInfo.brandId}, Cached: ${brandInfo.cached})`)

    // 6. Her ürün için işlem yap
    const processResults = []
    const allVariants = []

    for (const urun of urunler) {
      const result = await processProduct(
        urun,
        storeId!,
        store.prefix,
        brandInfo.brandId,
        fiyatAraliklari,
        supabase
      )

      processResults.push(result)

      if (result.success && result.variants) {
        allVariants.push(...result.variants)
      }
    }

    // 7. Sonuçları özetle
    const successful = processResults.filter(r => r.success)
    const failed = processResults.filter(r => !r.success)

    console.log(`✅ ${successful.length} ürün hazır, ❌ ${failed.length} ürün atlandı`)

    // Başarısız ürünlerin detaylarını logla
    if (failed.length > 0) {
      console.log('❌ Başarısız ürünler:')
      failed.forEach(f => {
        console.log(`   - Ürün ID ${f.urunId}: ${f.error}`)
      })
    }

    if (allVariants.length === 0) {
      return NextResponse.json({
        success: false,
        error: 'Yüklenebilir varyant bulunamadı',
        details: failed.map(f => ({ urunId: f.urunId, error: f.error }))
      })
    }

    // 8. Dry run ise burada dur
    if (dryRun) {
      return NextResponse.json({
        success: true,
        dryRun: true,
        summary: {
          total: urunler.length,
          ready: successful.length,
          failed: failed.length,
          totalVariants: allVariants.length
        },
        details: processResults
      })
    }

    // 9. Trendyol'a gönder
    const uploadResult = await uploadToTrendyol(
      allVariants,
      credentials,
      storeId!,
      supabase
    )

    return NextResponse.json({
      success: uploadResult.success,
      summary: {
        total: urunler.length,
        prepared: successful.length,
        failed: failed.length,
        uploaded: uploadResult.uploadedCount,
        totalVariants: allVariants.length
      },
      details: processResults,
      uploadDetails: uploadResult
    })

  } catch (error) {
    console.error('Smart upload error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}

/**
 * Tek bir ürünü işler (kategori, barcode, fiyat, varyant)
 */
async function processProduct(
  urun: any,
  storeId: string,
  storePrefix: string,
  brandId: number,
  fiyatAraliklari: any[] | null,
  supabase: any
) {
  // 1. Temel validasyon
  if (!urun.baslik || !urun.lcw_fiyat || !urun.resimler || urun.resimler.length === 0) {
    return {
      success: false,
      urunId: urun.id,
      error: 'Eksik bilgiler (başlık/fiyat/görsel)'
    }
  }

  // 2. Kategori eşleştir
  const lcwKategori = Array.isArray(urun.kategori) && urun.kategori.length > 0
    ? urun.kategori[0]
    : null

  if (!lcwKategori) {
    return {
      success: false,
      urunId: urun.id,
      error: 'Kategori bilgisi yok'
    }
  }

  const { data: categoryMapping } = await supabase
    .from('trendyol_category_mapping')
    .select('*')
    .eq('lcw_kategori', lcwKategori)
    .eq('store_id', storeId)
    .single()

  if (!categoryMapping) {
    return {
      success: false,
      urunId: urun.id,
      error: `Kategori eşleşmesi yok: ${lcwKategori}`
    }
  }

  // 3. Fiyat hesapla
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

  // 4. Varyantlar oluştur
  const variants = createSmartVariants(
    urun,
    storePrefix,
    brandId,
    categoryMapping.trendyol_category_id,
    satisFiyati,
    Math.round(kdvOrani)
  )

  if (variants.length === 0) {
    return {
      success: false,
      urunId: urun.id,
      error: 'Stoklu beden yok'
    }
  }

  return {
    success: true,
    urunId: urun.id,
    lcwKod: urun.lcw_urun_kodu,
    kategori: lcwKategori,
    variants,
    variantCount: variants.length
  }
}

/**
 * Ürün için varyantlar oluşturur (her beden için)
 */
function createSmartVariants(
  urun: any,
  storePrefix: string,
  brandId: number,
  categoryId: number,
  satisFiyati: number,
  kdvOrani: number
) {
  const variants = []

  if (!urun.bedenler_stok || typeof urun.bedenler_stok !== 'object') {
    return variants
  }

  // Trendyol string array bekliyor: ["url1", "url2"]
  const images = urun.resimler.slice(0, 5)
  const productMainId = `${storePrefix}-${urun.lcw_urun_kodu?.split('-')[0] || urun.id}`

  for (const [bedenAdi, bedenData] of Object.entries(urun.bedenler_stok)) {
    const stok = (bedenData as any).stok || (bedenData as any).toplam_stok || 0

    if (stok <= 0) continue

    // Unique barcode: PREFIX-KOD-BEDEN
    const barcode = `${storePrefix}-${urun.lcw_urun_kodu}-${bedenAdi}`.toUpperCase()

    variants.push({
      barcode,
      title: urun.baslik,
      productMainId,
      brandId,
      categoryId,
      quantity: stok,
      stockCode: barcode,
      description: urun.aciklama || urun.baslik,
      currencyType: 'TRY',
      listPrice: satisFiyati,
      salePrice: satisFiyati,
      vatRate: kdvOrani,
      cargoCompanyId: 10,
      images,
      attributes: []
    })
  }

  return variants
}

/**
 * Varyantları Trendyol'a yükler
 */
async function uploadToTrendyol(
  variants: any[],
  credentials: any,
  storeId: string,
  supabase: any
) {
  const batches = chunkArray(variants, 1000)
  const auth = Buffer.from(`${credentials.api_key}:${credentials.api_secret}`).toString('base64')
  const batchId = crypto.randomUUID()

  let uploadedCount = 0
  const responses = []

  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i]

    console.log(`📤 Batch ${i + 1}/${batches.length} gönderiliyor (${batch.length} varyant)`)

    const response = await fetch(
      `https://api.trendyol.com/integration/product/sellers/${credentials.supplier_id}/products`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json',
          'User-Agent': 'LCW-Trendyol-Dashboard/1.0'
        },
        body: JSON.stringify({ items: batch })
      }
    )

    const responseText = await response.text()
    let responseData
    try {
      responseData = JSON.parse(responseText)
    } catch {
      responseData = { raw: responseText }
    }

    responses.push({
      batchIndex: i,
      success: response.ok,
      statusCode: response.status,
      data: responseData
    })

    if (response.ok) {
      uploadedCount += batch.length
      console.log(`✅ Batch ${i + 1} başarılı`)
    } else {
      console.error(`❌ Batch ${i + 1} başarısız:`, responseData)
    }

    // Log kaydet
    for (const variant of batch) {
      await supabase.from('trendyol_upload_logs').insert({
        batch_id: batchId,
        lcw_urun_kodu: variant.productMainId.split('-').slice(1).join('-'),
        trendyol_barcode: variant.barcode,
        status: response.ok ? 'success' : 'failed',
        error_message: response.ok ? null : responseText,
        request_payload: variant,
        response_data: responseData,
        store_id: storeId
      })
    }
  }

  return {
    success: responses.every(r => r.success),
    uploadedCount,
    batchCount: batches.length,
    batchId,
    responses
  }
}
