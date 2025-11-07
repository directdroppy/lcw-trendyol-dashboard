import { NextResponse } from 'next/server'

/**
 * Trendyol markalarını çeker
 */
export async function POST(request: Request) {
  try {
    const { apiKey, apiSecret } = await request.json()

    if (!apiKey || !apiSecret) {
      return NextResponse.json(
        { success: false, error: 'API credentials gerekli' },
        { status: 400 }
      )
    }

    const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')

    // Trendyol markalarını çek (Postman collection'dan doğru endpoint)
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
      console.error('Trendyol brands error:', response.status, errorText)

      return NextResponse.json({
        success: false,
        error: 'Markalar alınamadı',
        details: `HTTP ${response.status}: ${errorText}`
      }, { status: 200 })
    }

    const data = await response.json()
    const brands = data.brands || []

    // LC Waikiki markasını bul
    const lcwBrand = brands.find((b: any) =>
      b.name.toLowerCase().includes('waikiki') ||
      b.name.toLowerCase().includes('lcw') ||
      b.name.toLowerCase() === 'lc waikiki'
    )

    return NextResponse.json({
      success: true,
      totalBrands: brands.length,
      brands: brands,
      lcwBrand: lcwBrand || null,
      // Popüler markaların örnekleri
      sampleBrands: brands.slice(0, 20).map((b: any) => ({
        id: b.id,
        name: b.name
      }))
    })

  } catch (error) {
    console.error('Trendyol brands fetch error:', error)
    return NextResponse.json({
      success: false,
      error: 'Markalar alınamadı',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}
