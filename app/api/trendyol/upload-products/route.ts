import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getStoreIdFromRequest, validateStoreId } from '@/lib/store-helpers'
import {
  createSizeVariants,
  chunkArray,
  validateProduct,
  findSizeAttributeId,
  type TrendyolVariant
} from '@/lib/trendyol-helpers'

/**
 * Trendyol'a ürün yükleme endpoint'i (Varyant Sistemi)
 *
 * ÖNEMLİ:
 * - Her beden için AYRI ürün oluşturulur (varyant sistemi)
 * - Aynı productMainId ile gruplanır
 * - Her varyantın unique barcode'u olmalı
 * - Maksimum 1000 item/request (Trendyol limiti)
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
    const { urunIds, categoryId, brandId, cargoCompanyId = 10 } = body

    if (!urunIds || !Array.isArray(urunIds) || urunIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Ürün ID listesi gerekli' },
        { status: 400 }
      )
    }

    if (!categoryId || !brandId) {
      return NextResponse.json(
        { success: false, error: 'Kategori ID ve Brand ID gerekli' },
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

    // Ürünleri getir (PAYLAŞIMLI HAVUZDAN - tüm mağazalar erişebilir)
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

    // Fiyat aralıklarını al (dinamik fiyatlandırma için, store bazlı)
    const { data: fiyatAraliklari } = await supabase
      .from('fiyat_araliklari')
      .select('*')
      .eq('aktif', true)
      .eq('store_id', storeId!)
      .order('min_fiyat')

    // 🔍 ADIM 1: Kategori attribute'larını çek (beden attribute ID'si için)
    let sizeAttributeId: number | undefined
    try {
      const attrResponse = await fetch(
        `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/trendyol/category-attributes`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            categoryId,
            apiKey: credentials.api_key,
            apiSecret: credentials.api_secret
          })
        }
      )
      const attrData = await attrResponse.json()
      if (attrData.success) {
        sizeAttributeId = findSizeAttributeId(attrData.attributes || [])
        console.log(`✅ Beden attribute ID bulundu: ${sizeAttributeId}`)
      } else {
        console.warn('⚠️ Kategori attribute\'ları alınamadı, beden attribute olmadan devam ediliyor')
      }
    } catch (attrError) {
      console.warn('⚠️ Attribute fetch hatası:', attrError)
    }

    // 📦 ADIM 2: Tüm varyantları oluştur
    const allVariants: TrendyolVariant[] = []
    const variantMetadata: Array<{ urun: any; variants: TrendyolVariant[] }> = []

    for (const urun of urunler) {
      // Validasyon
      const validation = validateProduct(urun)
      if (!validation.valid) {
        console.warn(`❌ Ürün ${urun.lcw_urun_kodu}: ${validation.error}, atlanıyor`)
        continue
      }

      // Fiyat hesaplama (dinamik fiyatlandırma)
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

      // 🎯 Beden varyantları oluştur (her beden için ayrı item)
      const variants = createSizeVariants(
        urun,
        {
          brandId: Number(brandId),
          categoryId: Number(categoryId),
          cargoCompanyId: Number(cargoCompanyId),
          satisFiyati,
          kdvOrani
        },
        sizeAttributeId
      )

      if (variants.length > 0) {
        allVariants.push(...variants)
        variantMetadata.push({ urun, variants })
        console.log(`✅ ${urun.lcw_urun_kodu}: ${variants.length} beden varyantı oluşturuldu`)
      } else {
        console.warn(`⚠️ ${urun.lcw_urun_kodu}: Hiç varyant oluşturulamadı`)
      }
    }

    if (allVariants.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Yüklenebilir varyant bulunamadı (stoksuz bedenler veya eksik bilgiler)' },
        { status: 400 }
      )
    }

    console.log(`📊 Toplam ${allVariants.length} varyant oluşturuldu`)

    // ⚠️ ADIM 3: Batch kontrolü (Trendyol max 1000 item/request)
    const batches = chunkArray(allVariants, 1000)
    console.log(`📦 ${batches.length} batch'e bölündü (her batch max 1000 item)`)

    // 🚀 ADIM 4: Trendyol API'ye gönder (batch'ler halinde)
    const auth = Buffer.from(`${credentials.api_key}:${credentials.api_secret}`).toString('base64')
    const batchId = crypto.randomUUID()

    let totalUploaded = 0
    const responses: any[] = []

    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex]
      console.log(`🔄 Batch ${batchIndex + 1}/${batches.length} gönderiliyor (${batch.length} item)...`)

      const trendyolPayload = { items: batch }

      const response = await fetch(
        `https://api.trendyol.com/integration/product/sellers/${credentials.supplier_id}/products`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json',
            'User-Agent': 'LCW-Trendyol-Dashboard/1.0'
          },
          body: JSON.stringify(trendyolPayload)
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
        batchIndex,
        success: response.ok,
        statusCode: response.status,
        data: responseData
      })

      // 📝 ADIM 5: Her varyant için log kaydet
      for (const variant of batch) {
        // Metadata'dan hangi ürüne ait olduğunu bul
        const metadata = variantMetadata.find(m =>
          m.variants.some(v => v.barcode === variant.barcode)
        )

        if (metadata) {
          await supabase.from('trendyol_upload_logs').insert({
            batch_id: batchId,
            urun_id: metadata.urun.id,
            lcw_urun_kodu: metadata.urun.lcw_urun_kodu,
            trendyol_barcode: variant.barcode,
            status: response.ok ? 'success' : 'failed',
            error_message: response.ok ? null : responseText,
            request_payload: variant,
            response_data: responseData,
            store_id: storeId // Hangi mağazanın yüklediğini kaydet
          })
        }
      }

      // 🗺️ ADIM 6: Başarılı yüklemeleri mapping tablosuna ekle
      if (response.ok) {
        for (const variant of batch) {
          const metadata = variantMetadata.find(m =>
            m.variants.some(v => v.barcode === variant.barcode)
          )

          if (metadata) {
            await supabase.from('trendyol_product_mapping').insert({
              urun_id: metadata.urun.id,
              lcw_urun_kodu: metadata.urun.lcw_urun_kodu,
              trendyol_barcode: variant.barcode,
              trendyol_product_main_id: variant.productMainId,
              trendyol_category_id: categoryId,
              trendyol_brand_id: brandId,
              store_id: storeId // Her mağaza kendi mapping'ini tutar
            }).select()
          }
        }

        totalUploaded += batch.length
        console.log(`✅ Batch ${batchIndex + 1} başarılı (${batch.length} varyant)`)
      } else {
        console.error(`❌ Batch ${batchIndex + 1} başarısız:`, responseData)
      }
    }

    // 📊 ADIM 7: Final response
    const allSuccess = responses.every(r => r.success)

    if (!allSuccess) {
      const failedBatches = responses.filter(r => !r.success)
      return NextResponse.json({
        success: false,
        error: `${failedBatches.length}/${batches.length} batch başarısız oldu`,
        totalVariants: allVariants.length,
        uploadedVariants: totalUploaded,
        batchId,
        responses
      }, { status: 200 })
    }

    return NextResponse.json({
      success: true,
      message: `${allVariants.length} varyant (${variantMetadata.length} ürün) Trendyol'a gönderildi`,
      totalProducts: variantMetadata.length,
      totalVariants: allVariants.length,
      uploadedCount: totalUploaded,
      batchCount: batches.length,
      batchId,
      responses
    })

  } catch (error) {
    console.error('Trendyol upload error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}
