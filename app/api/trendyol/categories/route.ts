import { NextResponse } from 'next/server'

/**
 * Trendyol kategorilerini çeker
 * GET isteği ile API credentials alır
 */
export async function POST(request: Request) {
  try {
    const { apiKey, apiSecret, supplierId } = await request.json()

    if (!apiKey || !apiSecret || !supplierId) {
      return NextResponse.json(
        { success: false, error: 'API credentials gerekli' },
        { status: 400 }
      )
    }

    const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')

    // Trendyol kategorilerini çek (Postman collection'dan doğru endpoint)
    const response = await fetch(
      'https://api.trendyol.com/integration/product/product-categories',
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
      console.error('Trendyol categories error:', response.status, errorText)

      return NextResponse.json({
        success: false,
        error: 'Kategoriler alınamadı',
        details: `HTTP ${response.status}: ${errorText}`
      }, { status: 200 })
    }

    const data = await response.json()

    // Kategorileri düzenle - sadece leaf kategorileri al (product upload için bunlar gerekli)
    const categories = data.categories || []
    const leafCategories = categories.filter((cat: any) => !cat.subCategories || cat.subCategories.length === 0)

    return NextResponse.json({
      success: true,
      totalCategories: categories.length,
      leafCategories: leafCategories.length,
      categories: categories,
      // İstatistik için
      stats: {
        total: categories.length,
        leafOnly: leafCategories.length,
        withSubCategories: categories.filter((cat: any) => cat.subCategories && cat.subCategories.length > 0).length
      }
    })

  } catch (error) {
    console.error('Trendyol categories fetch error:', error)
    return NextResponse.json({
      success: false,
      error: 'Kategoriler alınamadı',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}
