import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getStoreIdFromRequest, validateStoreId } from '@/lib/store-helpers'

/**
 * Trendyol envanterindeki ürünleri çeker
 * GET /api/trendyol/products?page=0&size=50&approved=true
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
    const page = parseInt(searchParams.get('page') || '0')
    const size = parseInt(searchParams.get('size') || '50')
    const approved = searchParams.get('approved') // 'true', 'false', null = all
    const barcode = searchParams.get('barcode') // Spesifik barcode ara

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

    const auth = Buffer.from(`${credentials.api_key}:${credentials.api_secret}`).toString('base64')

    // Query parametreleri oluştur
    const params = new URLSearchParams({
      page: page.toString(),
      size: size.toString()
    })

    // Approved filter (true/false)
    if (approved !== null) {
      params.append('approved', approved)
    }

    // Barcode filter
    if (barcode) {
      params.append('barcode', barcode)
    }

    // Trendyol API'den ürünleri çek
    // Postman Collection: GET /integration/product/sellers/{supplierId}/products
    const response = await fetch(
      `https://api.trendyol.com/integration/product/sellers/${credentials.supplier_id}/products?${params.toString()}`,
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

    // Response analizi
    const products = data.content || []
    const totalElements = data.totalElements || 0
    const totalPages = data.totalPages || 0

    return NextResponse.json({
      success: true,
      products,
      pagination: {
        page,
        size,
        totalElements,
        totalPages,
        currentElements: products.length
      },
      filters: {
        approved,
        barcode
      }
    })

  } catch (error) {
    console.error('Trendyol products fetch error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}
