import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getStoreIdFromRequest, validateStoreId } from '@/lib/store-helpers'

/**
 * Trendyol Webhook Yönetimi
 *
 * Webhook'lar sipariş bildirimleri, stok güncellemeleri gibi event'ler için kullanılır.
 *
 * Desteklenen Event Tipleri:
 * - CREATED: Sipariş oluşturulduğunda
 * - PICKING: Hazırlanma aşamasında
 * - CANCELLED: İptal edildiğinde
 */

const TRENDYOL_WEBHOOK_BASE = 'https://api.trendyol.com/integration/webhook/sellers'

/**
 * Webhook listesini getir
 * GET /api/trendyol/webhooks
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient()

    const storeId = getStoreIdFromRequest(request)
    const validation = validateStoreId(storeId)

    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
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
      `${TRENDYOL_WEBHOOK_BASE}/${credentials.supplier_id}/webhooks`,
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

    return NextResponse.json({
      success: true,
      webhooks: Array.isArray(data) ? data : data.webhooks || []
    })

  } catch (error) {
    console.error('Webhook list error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}

/**
 * Yeni webhook oluştur
 * POST /api/trendyol/webhooks
 *
 * Body:
 * {
 *   "url": "https://yourdomain.com/webhook",
 *   "authenticationType": "API_KEY",
 *   "apiKey": "your-secret-key",
 *   "subscribedStatuses": ["CREATED", "PICKING", "CANCELLED"]
 * }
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
    const {
      url,
      authenticationType = 'API_KEY',
      apiKey,
      username,
      password,
      subscribedStatuses = ['CREATED', 'PICKING', 'CANCELLED']
    } = body

    if (!url) {
      return NextResponse.json(
        { success: false, error: 'Webhook URL gerekli' },
        { status: 400 }
      )
    }

    if (authenticationType === 'API_KEY' && !apiKey) {
      return NextResponse.json(
        { success: false, error: 'API Key gerekli' },
        { status: 400 }
      )
    }

    if (authenticationType === 'BASIC_AUTH' && (!username || !password)) {
      return NextResponse.json(
        { success: false, error: 'Username ve Password gerekli' },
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

    const webhookPayload: any = {
      url,
      authenticationType,
      subscribedStatuses
    }

    if (authenticationType === 'API_KEY') {
      webhookPayload.apiKey = apiKey
    } else if (authenticationType === 'BASIC_AUTH') {
      webhookPayload.username = username
      webhookPayload.password = password
    }

    const response = await fetch(
      `${TRENDYOL_WEBHOOK_BASE}/${credentials.supplier_id}/webhooks`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json',
          'User-Agent': 'LCW-Trendyol-Dashboard/1.0'
        },
        body: JSON.stringify(webhookPayload)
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
        error: 'Webhook oluşturulamadı',
        details: responseData,
        statusCode: response.status
      }, { status: 200 })
    }

    return NextResponse.json({
      success: true,
      message: 'Webhook başarıyla oluşturuldu',
      webhook: responseData
    })

  } catch (error) {
    console.error('Webhook create error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}

/**
 * Webhook güncelle
 * PUT /api/trendyol/webhooks?webhookId={id}
 */
export async function PUT(request: Request) {
  try {
    const supabase = await createClient()

    const storeId = getStoreIdFromRequest(request)
    const validation = validateStoreId(storeId)

    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const webhookId = searchParams.get('webhookId')

    if (!webhookId) {
      return NextResponse.json(
        { success: false, error: 'webhookId parametresi gerekli' },
        { status: 400 }
      )
    }

    const body = await request.json()
    const { url, authenticationType, apiKey, username, password, subscribedStatuses } = body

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

    const webhookPayload: any = {}
    if (url) webhookPayload.url = url
    if (authenticationType) webhookPayload.authenticationType = authenticationType
    if (subscribedStatuses) webhookPayload.subscribedStatuses = subscribedStatuses
    if (apiKey) webhookPayload.apiKey = apiKey
    if (username) webhookPayload.username = username
    if (password) webhookPayload.password = password

    const response = await fetch(
      `${TRENDYOL_WEBHOOK_BASE}/${credentials.supplier_id}/webhooks/${webhookId}`,
      {
        method: 'PUT',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json',
          'User-Agent': 'LCW-Trendyol-Dashboard/1.0'
        },
        body: JSON.stringify(webhookPayload)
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
        error: 'Webhook güncellenemedi',
        details: responseData,
        statusCode: response.status
      }, { status: 200 })
    }

    return NextResponse.json({
      success: true,
      message: 'Webhook başarıyla güncellendi',
      webhook: responseData
    })

  } catch (error) {
    console.error('Webhook update error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}

/**
 * Webhook sil
 * DELETE /api/trendyol/webhooks?webhookId={id}
 */
export async function DELETE(request: Request) {
  try {
    const supabase = await createClient()

    const storeId = getStoreIdFromRequest(request)
    const validation = validateStoreId(storeId)

    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const webhookId = searchParams.get('webhookId')

    if (!webhookId) {
      return NextResponse.json(
        { success: false, error: 'webhookId parametresi gerekli' },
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
      `${TRENDYOL_WEBHOOK_BASE}/${credentials.supplier_id}/webhooks/${webhookId}`,
      {
        method: 'DELETE',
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
        error: 'Webhook silinemedi',
        details: errorText,
        statusCode: response.status
      }, { status: 200 })
    }

    return NextResponse.json({
      success: true,
      message: 'Webhook başarıyla silindi'
    })

  } catch (error) {
    console.error('Webhook delete error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}
