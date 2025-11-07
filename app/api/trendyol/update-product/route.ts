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
 * Trendyol'da mevcut ürünleri güncelleme endpoint'i
 *
 * PUT /integration/product/sellers/{supplierId}/products
 *
 * Kullanım:
 * - Ürün başlığı, açıklama, fiyat, kategori değişiklikleri
 * - Görsel ekleme/çıkarma
 * - Attribute güncelleme
 *
 * NOT: Barcode değiştirilemez!
 */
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
    const { urunIds, categoryId, brandId, cargoCompanyId = 10 } = body

    if (!urunIds || !Array.isArray(urunIds) || urunIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Ürün ID listesi gerekli' },
        { status: 400 }
      )
    }

    // Credentials'ları al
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

    // Ürünleri ve mapping bilgilerini getir
    const { data: mappings, error: mappingError } = await supabase
      .from('trendyol_product_mapping')
      .select('*, urunler!inner(*)')
      .in('urun_id', urunIds)
      .eq('store_id', storeId!)

    if (mappingError || !mappings || mappings.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Trendyol\'a yüklenmiş ürün bulunamadı' },
        { status: 400 }
      )
    }

    // Fiyat aralıklarını al
    const { data: fiyatAraliklari } = await supabase
      .from('fiyat_araliklari')
      .select('*')
      .eq('aktif', true)
      .eq('store_id', storeId!)
      .order('min_fiyat')

    // Kategori attribute'larını çek (beden attribute ID'si için)
    let sizeAttributeId: number | undefined
    if (categoryId) {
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
        }
      } catch (error) {
        console.warn('⚠️ Attribute fetch hatası:', error)
      }
    }

    // Güncellenecek varyantları oluştur
    const allVariants: TrendyolVariant[] = []

    for (const mapping of mappings) {
      const urun = mapping.urunler

      if (!urun) continue

      // Validasyon
      const validation = validateProduct(urun)
      if (!validation.valid) {
        console.warn(`❌ Ürün ${urun.lcw_urun_kodu}: ${validation.error}, atlanıyor`)
        continue
      }

      // Fiyat hesaplama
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

      // Varyantları oluştur
      const variants = createSizeVariants(
        urun,
        {
          brandId: brandId ? Number(brandId) : mapping.trendyol_brand_id,
          categoryId: categoryId ? Number(categoryId) : mapping.trendyol_category_id,
          cargoCompanyId: Number(cargoCompanyId),
          satisFiyati,
          kdvOrani
        },
        sizeAttributeId
      )

      if (variants.length > 0) {
        allVariants.push(...variants)
      }
    }

    if (allVariants.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Güncellenebilir varyant bulunamadı' },
        { status: 400 }
      )
    }

    // Batch'lere böl
    const batches = chunkArray(allVariants, 1000)
    const auth = Buffer.from(`${credentials.api_key}:${credentials.api_secret}`).toString('base64')

    let totalUpdated = 0
    const responses: any[] = []

    // Trendyol API'ye gönder (PUT)
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex]
      console.log(`🔄 Batch ${batchIndex + 1}/${batches.length} güncelleniyor (${batch.length} item)...`)

      const response = await fetch(
        `https://api.trendyol.com/integration/product/sellers/${credentials.supplier_id}/products`,
        {
          method: 'PUT',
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
        batchIndex,
        success: response.ok,
        statusCode: response.status,
        data: responseData
      })

      if (response.ok) {
        totalUpdated += batch.length
        console.log(`✅ Batch ${batchIndex + 1} başarılı (${batch.length} varyant)`)

        // Mapping tablosunu güncelle
        for (const variant of batch) {
          await supabase
            .from('trendyol_product_mapping')
            .update({
              last_sync_at: new Date().toISOString(),
              trendyol_category_id: categoryId || undefined,
              trendyol_brand_id: brandId || undefined
            })
            .eq('trendyol_barcode', variant.barcode)
            .eq('store_id', storeId!)
        }
      } else {
        console.error(`❌ Batch ${batchIndex + 1} başarısız:`, responseData)
      }
    }

    const allSuccess = responses.every(r => r.success)

    if (!allSuccess) {
      const failedBatches = responses.filter(r => !r.success)
      return NextResponse.json({
        success: false,
        error: `${failedBatches.length}/${batches.length} batch başarısız oldu`,
        totalVariants: allVariants.length,
        updatedVariants: totalUpdated,
        responses
      }, { status: 200 })
    }

    return NextResponse.json({
      success: true,
      message: `${allVariants.length} varyant güncellendi`,
      totalVariants: allVariants.length,
      updatedCount: totalUpdated,
      batchCount: batches.length,
      responses
    })

  } catch (error) {
    console.error('Trendyol update error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}
