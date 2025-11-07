import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getStoreIdFromRequest, validateStoreId } from '@/lib/store-helpers'

/**
 * Trendyol kategori için gerekli attribute'ları çeker
 * Her kategorinin farklı zorunlu alanları vardır (renk, beden, materyal vb)
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient()

    const { categoryId, apiKey, apiSecret } = await request.json()

    if (!categoryId) {
      return NextResponse.json(
        { success: false, error: 'Category ID gerekli' },
        { status: 400 }
      )
    }

    // Credentials varsa kullan, yoksa database'den çek
    let credentials = { api_key: apiKey, api_secret: apiSecret }

    if (!apiKey || !apiSecret) {
      // Store ID validation
      const storeId = getStoreIdFromRequest(request)
      const validation = validateStoreId(storeId)

      if (!validation.valid) {
        return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
      }

      const { data: dbCreds } = await supabase
        .from('trendyol_credentials')
        .select('*')
        .eq('is_active', true)
        .eq('store_id', storeId!)
        .single()

      if (!dbCreds) {
        return NextResponse.json(
          { success: false, error: 'API credentials bulunamadı' },
          { status: 400 }
        )
      }
      credentials = { api_key: dbCreds.api_key, api_secret: dbCreds.api_secret }
    }

    const auth = Buffer.from(`${credentials.api_key}:${credentials.api_secret}`).toString('base64')

    // Trendyol'dan kategori attribute'larını çek
    const response = await fetch(
      `https://api.trendyol.com/integration/product/category/attributes?categoryId=${categoryId}`,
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
        error: 'Kategori attribute\'ları alınamadı',
        details: errorText,
        statusCode: response.status
      }, { status: 200 })
    }

    const data = await response.json()

    // Attribute'ları kategorize et
    const requiredAttributes = data.categoryAttributes?.filter((attr: any) => attr.required) || []
    const optionalAttributes = data.categoryAttributes?.filter((attr: any) => !attr.required) || []

    // Önemli attribute'ları belirle (renk, beden, materyal vb)
    const colorAttr = data.categoryAttributes?.find((attr: any) =>
      attr.attribute?.name?.toLowerCase().includes('renk') ||
      attr.attribute?.name?.toLowerCase().includes('color')
    )

    const sizeAttr = data.categoryAttributes?.find((attr: any) =>
      attr.attribute?.name?.toLowerCase().includes('beden') ||
      attr.attribute?.name?.toLowerCase().includes('size')
    )

    const materialAttr = data.categoryAttributes?.find((attr: any) =>
      attr.attribute?.name?.toLowerCase().includes('materyal') ||
      attr.attribute?.name?.toLowerCase().includes('material')
    )

    return NextResponse.json({
      success: true,
      categoryId,
      totalAttributes: data.categoryAttributes?.length || 0,
      requiredCount: requiredAttributes.length,
      optionalCount: optionalAttributes.length,
      attributes: data.categoryAttributes || [],
      requiredAttributes,
      optionalAttributes,
      keyAttributes: {
        color: colorAttr,
        size: sizeAttr,
        material: materialAttr
      }
    })

  } catch (error) {
    console.error('Category attributes error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}
