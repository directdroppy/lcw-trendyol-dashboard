import { NextResponse } from 'next/server'

/**
 * Trendyol'da marka ara
 * "Markasız", "Generic", "No Brand" gibi seçenekleri bulmak için
 */
export async function POST(request: Request) {
  try {
    const { apiKey, apiSecret, searchTerm } = await request.json()

    if (!apiKey || !apiSecret) {
      return NextResponse.json(
        { success: false, error: 'API credentials gerekli' },
        { status: 400 }
      )
    }

    const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')

    // Tüm markaları çek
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
      return NextResponse.json({
        success: false,
        error: 'Markalar alınamadı',
        details: errorText
      }, { status: 200 })
    }

    const data = await response.json()
    const brands = data.brands || []

    // Arama terimi varsa filtrele
    let filteredBrands = brands
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filteredBrands = brands.filter((b: any) =>
        b.name.toLowerCase().includes(term)
      )
    }

    // Generic/Markasız seçeneklerini ara
    const genericBrands = brands.filter((b: any) => {
      const name = b.name.toLowerCase()
      return name.includes('no brand') ||
             name.includes('generic') ||
             name.includes('markasız') ||
             name.includes('unbranded') ||
             name.includes('other') ||
             name.includes('diğer')
    })

    return NextResponse.json({
      success: true,
      totalBrands: brands.length,
      searchResults: filteredBrands.slice(0, 50), // İlk 50 sonuç
      genericBrands: genericBrands,
      // Popüler markalar
      recommendedBrands: brands.filter((b: any) => {
        const name = b.name.toLowerCase()
        return name.includes('trendyol') ||
               name.includes('collection') ||
               name === 'other'
      })
    })

  } catch (error) {
    console.error('Brand search error:', error)
    return NextResponse.json({
      success: false,
      error: 'Marka arama hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}
