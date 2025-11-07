import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getStoreIdFromRequest, validateStoreId } from '@/lib/store-helpers'

/**
 * Webhook Aktif/Pasif Etme
 *
 * POST /api/trendyol/webhooks/toggle?webhookId={id}&action={activate|deactivate}
 */

const TRENDYOL_WEBHOOK_BASE = 'https://api.trendyol.com/integration/webhook/sellers'

export async function POST(request: Request) {
  try {
    const supabase = await createClient()

    const storeId = getStoreIdFromRequest(request)
    const validation = validateStoreId(storeId)

    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const webhookId = searchParams.get('webhookId')
    const action = searchParams.get('action') // 'activate' or 'deactivate'

    if (!webhookId) {
      return NextResponse.json(
        { success: false, error: 'webhookId parametresi gerekli' },
        { status: 400 }
      )
    }

    if (!action || !['activate', 'deactivate'].includes(action)) {
      return NextResponse.json(
        { success: false, error: 'action parametresi "activate" veya "deactivate" olmalı' },
        { status: 400 }
      )
    }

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

    const auth = Buffer.from(`${credentials.api_key}:${credentials.api_secret}`).toString('base64')

    const response = await fetch(
      `${TRENDYOL_WEBHOOK_BASE}/${credentials.supplier_id}/webhooks/${webhookId}/${action}`,
      {
        method: 'PUT',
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
        error: `Webhook ${action === 'activate' ? 'aktifleştirilemedi' : 'pasifleştirilemedi'}`,
        details: errorText,
        statusCode: response.status
      }, { status: 200 })
    }

    const responseText = await response.text()
    let responseData

    try {
      responseData = JSON.parse(responseText)
    } catch {
      responseData = { raw: responseText }
    }

    return NextResponse.json({
      success: true,
      message: `Webhook başarıyla ${action === 'activate' ? 'aktifleştirildi' : 'pasifleştirildi'}`,
      webhook: responseData
    })

  } catch (error) {
    console.error('Webhook toggle error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}
