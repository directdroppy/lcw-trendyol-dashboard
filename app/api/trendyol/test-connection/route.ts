import { NextResponse } from 'next/server'

/**
 * Trendyol API bağlantı testi
 * Test için API credentials gerekir
 */
export async function POST(request: Request) {
  try {
    const { apiKey, apiSecret, supplierId } = await request.json()

    if (!apiKey || !apiSecret || !supplierId) {
      return NextResponse.json(
        { success: false, error: 'API Key, API Secret ve Supplier ID gerekli' },
        { status: 400 }
      )
    }

    // Trendyol API'ye test isteği gönder
    // Brands endpoint basit bir test için uygun (kimlik doğrulama gerektirir)
    const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')

    const response = await fetch('https://api.trendyol.com/integration/product/brands', {
      method: 'GET',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
        'User-Agent': 'LCW-Trendyol-Dashboard/1.0'
      }
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Trendyol API error:', response.status, errorText)

      return NextResponse.json({
        success: false,
        error: 'API bağlantısı başarısız',
        details: `HTTP ${response.status}: ${errorText}`,
        statusCode: response.status
      }, { status: 200 }) // 200 döndür ama success: false
    }

    const data = await response.json()

    return NextResponse.json({
      success: true,
      message: 'Trendyol API bağlantısı başarılı!',
      brandCount: Array.isArray(data.brands) ? data.brands.length : 0,
      sampleBrands: Array.isArray(data.brands) ? data.brands.slice(0, 5).map((b: any) => b.name) : []
    })

  } catch (error) {
    console.error('Trendyol test connection error:', error)
    return NextResponse.json({
      success: false,
      error: 'Bağlantı hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}
