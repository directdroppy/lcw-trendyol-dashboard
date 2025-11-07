import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getStoreIdFromRequest, validateStoreId } from '@/lib/store-helpers'

/**
 * Trendyol'dan ürün silme endpoint'i
 *
 * DELETE /integration/product/sellers/{supplierId}/products
 *
 * Body: { "items": ["barcode1", "barcode2", ...] }
 *
 * Kullanım:
 * - Trendyol'dan ürün kaldırma
 * - Mapping tablosundan da otomatik silinir
 *
 * NOT: Bu işlem geri alınamaz!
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

    const body = await request.json()
    const { barcodes, urunIds } = body

    // Barcode veya urun ID ile silebilir
    let barcodesToDelete: string[] = []

    if (barcodes && Array.isArray(barcodes) && barcodes.length > 0) {
      barcodesToDelete = barcodes
    } else if (urunIds && Array.isArray(urunIds) && urunIds.length > 0) {
      // Ürün ID'lerinden barcode'ları bul
      const { data: mappings } = await supabase
        .from('trendyol_product_mapping')
        .select('trendyol_barcode')
        .in('urun_id', urunIds)
        .eq('store_id', storeId!)

      if (mappings && mappings.length > 0) {
        barcodesToDelete = mappings.map((m: any) => m.trendyol_barcode)
      }
    }

    if (barcodesToDelete.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Silinecek ürün bulunamadı (barcode veya urunIds gerekli)' },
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

    // Trendyol API'ye silme isteği gönder
    const auth = Buffer.from(`${credentials.api_key}:${credentials.api_secret}`).toString('base64')

    const response = await fetch(
      `https://api.trendyol.com/integration/product/sellers/${credentials.supplier_id}/products`,
      {
        method: 'DELETE',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json',
          'User-Agent': 'LCW-Trendyol-Dashboard/1.0'
        },
        body: JSON.stringify({ items: barcodesToDelete })
      }
    )

    const responseText = await response.text()
    let responseData

    try {
      responseData = JSON.parse(responseText)
    } catch {
      responseData = { raw: responseText }
    }

    if (!response.ok) {
      return NextResponse.json({
        success: false,
        error: 'Trendyol API hatası',
        details: responseData,
        statusCode: response.status
      }, { status: 200 })
    }

    // Başarılı silme sonrası mapping tablosundan da sil
    const { error: deleteError } = await supabase
      .from('trendyol_product_mapping')
      .delete()
      .in('trendyol_barcode', barcodesToDelete)
      .eq('store_id', storeId!)

    if (deleteError) {
      console.error('Mapping silme hatası:', deleteError)
      // Ama Trendyol'dan silindi, bu major hata değil
    }

    // Log kaydet
    await supabase.from('trendyol_upload_logs').insert({
      batch_id: crypto.randomUUID(),
      status: 'deleted',
      request_payload: { barcodes: barcodesToDelete },
      response_data: responseData,
      store_id: storeId
    })

    return NextResponse.json({
      success: true,
      message: `${barcodesToDelete.length} ürün Trendyol'dan silindi`,
      deletedCount: barcodesToDelete.length,
      barcodes: barcodesToDelete,
      response: responseData
    })

  } catch (error) {
    console.error('Trendyol delete error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}
