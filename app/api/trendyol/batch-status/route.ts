import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getStoreIdFromRequest, validateStoreId } from '@/lib/store-helpers'

/**
 * Trendyol batch request durumu kontrol endpoint'i
 *
 * GET /integration/product/sellers/{supplierId}/products/batch-requests/{batchRequestId}
 *
 * Kullanım:
 * - Ürün yükleme sonrası batch durumu kontrol
 * - Başarılı/başarısız item sayıları
 * - Hata detayları
 *
 * Trendyol async çalıştığı için bu endpoint kritik!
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

    const { searchParams } = new URL(request.url)
    const batchRequestId = searchParams.get('batchRequestId')

    if (!batchRequestId) {
      return NextResponse.json(
        { success: false, error: 'batchRequestId parametresi gerekli' },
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

    // Trendyol API'den batch durumunu çek
    const auth = Buffer.from(`${credentials.api_key}:${credentials.api_secret}`).toString('base64')

    const response = await fetch(
      `https://api.trendyol.com/integration/product/sellers/${credentials.supplier_id}/products/batch-requests/${batchRequestId}`,
      {
        method: 'GET',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json',
          'User-Agent': 'LCW-Trendyol-Dashboard/1.0'
        }
      }
    )

    if (!response.ok) {
      const errorText = await response.text()
      return NextResponse.json({
        success: false,
        error: 'Trendyol API hatası',
        details: errorText,
        statusCode: response.status
      }, { status: 200 })
    }

    const data = await response.json()

    /**
     * Trendyol batch response yapısı:
     * {
     *   batchRequestId: "uuid",
     *   creationDate: 1234567890,
     *   lastModification: 1234567890,
     *   status: "COMPLETED" | "IN_PROGRESS" | "FAILED",
     *   sourceType: "API",
     *   itemCount: 100,
     *   failedItemCount: 5,
     *   successItemCount: 95,
     *   items: [
     *     {
     *       requestItem: { barcode: "...", ... },
     *       status: "SUCCESS" | "FAILED",
     *       failureReasons: ["..."]
     *     }
     *   ]
     * }
     */

    // Başarılı ve başarısız item'ları ayır
    const items = data.items || []
    const successItems = items.filter((item: any) => item.status === 'SUCCESS')
    const failedItems = items.filter((item: any) => item.status === 'FAILED')

    // Hata detaylarını topla
    const errorDetails = failedItems.map((item: any) => ({
      barcode: item.requestItem?.barcode,
      reasons: item.failureReasons || []
    }))

    return NextResponse.json({
      success: true,
      batchRequestId: data.batchRequestId,
      status: data.status,
      creationDate: data.creationDate,
      lastModification: data.lastModification,
      summary: {
        total: data.itemCount || items.length,
        success: data.successItemCount || successItems.length,
        failed: data.failedItemCount || failedItems.length
      },
      errors: errorDetails.length > 0 ? errorDetails : undefined,
      rawResponse: data
    })

  } catch (error) {
    console.error('Batch status check error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}

/**
 * Batch ID ile log bilgilerini getir
 * POST body: { batchId: "uuid" }
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient()

    const storeId = getStoreIdFromRequest(request)
    const validation = validateStoreId(storeId)

    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
    }

    const body = await request.json()
    const { batchId } = body

    if (!batchId) {
      return NextResponse.json(
        { success: false, error: 'batchId gerekli' },
        { status: 400 }
      )
    }

    // Local log kayıtlarını getir
    const { data: logs, error } = await supabase
      .from('trendyol_upload_logs')
      .select('*')
      .eq('batch_id', batchId)
      .eq('store_id', storeId!)
      .order('created_at', { ascending: false })

    if (error) {
      return NextResponse.json({
        success: false,
        error: 'Log kayıtları alınamadı',
        details: error.message
      }, { status: 500 })
    }

    const successLogs = logs?.filter((log: any) => log.status === 'success') || []
    const failedLogs = logs?.filter((log: any) => log.status === 'failed') || []

    return NextResponse.json({
      success: true,
      batchId,
      summary: {
        total: logs?.length || 0,
        success: successLogs.length,
        failed: failedLogs.length
      },
      logs: logs || []
    })

  } catch (error) {
    console.error('Batch log fetch error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}
