import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getStoreIdFromRequest, validateStoreId } from '@/lib/store-helpers'

/**
 * Kategori Otomatik Eşleştirme API
 *
 * LC Waikiki kategorilerini Trendyol kategorileri ile otomatik eşleştirir
 *
 * Mantık:
 * 1. Tüm unique LC Waikiki kategorilerini al
 * 2. Trendyol kategorilerini çek
 * 3. Fuzzy matching ile eşleştir
 * 4. Confidence score hesapla
 * 5. Store bazlı kaydet
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient()

    // Store ID validation
    const storeId = getStoreIdFromRequest(request)
    const validation = validateStoreId(storeId)

    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
    }

    // Credentials al
    const { data: credentials } = await supabase
      .from('trendyol_credentials')
      .select('*')
      .eq('is_active', true)
      .eq('store_id', storeId!)
      .single()

    if (!credentials) {
      return NextResponse.json(
        { success: false, error: 'Trendyol API bilgileri bulunamadı' },
        { status: 400 }
      )
    }

    // 1. LC Waikiki kategorilerini al (unique)
    const { data: urunler } = await supabase
      .from('urunler')
      .select('kategori')
      .not('kategori', 'is', null)
      .limit(1000)

    if (!urunler || urunler.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Ürün bulunamadı' },
        { status: 400 }
      )
    }

    // Unique kategorileri topla
    const uniqueCategories = new Set<string>()
    urunler.forEach((urun: any) => {
      if (Array.isArray(urun.kategori) && urun.kategori.length > 0) {
        // İlk kategoriyi ana kategori olarak al
        uniqueCategories.add(urun.kategori[0])
      }
    })

    console.log(`📋 ${uniqueCategories.size} unique LC Waikiki kategorisi bulundu`)

    // 2. Trendyol kategorilerini çek
    const auth = Buffer.from(`${credentials.api_key}:${credentials.api_secret}`).toString('base64')

    const trendyolResponse = await fetch(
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

    if (!trendyolResponse.ok) {
      return NextResponse.json(
        { success: false, error: 'Trendyol kategorileri çekilemedi' },
        { status: 500 }
      )
    }

    const trendyolData = await trendyolResponse.json()
    const trendyolCategories = trendyolData.categories || []

    console.log(`📦 ${trendyolCategories.length} Trendyol kategorisi alındı`)

    // 3. Eşleştirme yap
    const matched: any[] = []
    const needsReview: any[] = []

    for (const lcwCategory of Array.from(uniqueCategories)) {
      const match = findBestMatch(lcwCategory, trendyolCategories)

      if (match && match.confidence >= 0.7) {
        // Yüksek güvenle eşleşti
        matched.push({
          lcw_kategori: lcwCategory,
          trendyol_category_id: match.category.id,
          trendyol_category_name: match.category.name,
          confidence_score: match.confidence,
          store_id: storeId
        })
      } else if (match) {
        // Düşük güvenle eşleşti - manuel kontrol gerek
        needsReview.push({
          lcw_kategori: lcwCategory,
          suggested_category: match.category,
          confidence_score: match.confidence
        })
      } else {
        // Eşleşme bulunamadı
        needsReview.push({
          lcw_kategori: lcwCategory,
          suggested_category: null,
          confidence_score: 0
        })
      }
    }

    // 4. Otomatik eşleştirmeleri kaydet
    if (matched.length > 0) {
      const { error: insertError } = await supabase
        .from('trendyol_category_mapping')
        .upsert(matched, {
          onConflict: 'lcw_kategori,store_id'
        })

      if (insertError) {
        console.error('Kategori kayıt hatası:', insertError)
      }
    }

    return NextResponse.json({
      success: true,
      summary: {
        total: uniqueCategories.size,
        matched: matched.length,
        needsReview: needsReview.length
      },
      matched,
      needsReview
    })

  } catch (error) {
    console.error('Auto-match categories error:', error)
    return NextResponse.json({
      success: false,
      error: 'Sunucu hatası',
      details: error instanceof Error ? error.message : 'Bilinmeyen hata'
    }, { status: 500 })
  }
}

/**
 * Fuzzy matching ile en iyi kategoriyi bulur
 */
function findBestMatch(lcwCategory: string, trendyolCategories: any[]): { category: any; confidence: number } | null {
  let bestMatch: any = null
  let bestScore = 0

  // Normalize edilmiş LC Waikiki kategorisi
  const lcwNormalized = lcwCategory.toLowerCase().trim()

  for (const tCategory of trendyolCategories) {
    const tNormalized = tCategory.name?.toLowerCase().trim() || ''

    // Tam eşleşme
    if (lcwNormalized === tNormalized) {
      return { category: tCategory, confidence: 1.0 }
    }

    // İçerme kontrolü
    if (tNormalized.includes(lcwNormalized) || lcwNormalized.includes(tNormalized)) {
      const score = 0.8
      if (score > bestScore) {
        bestScore = score
        bestMatch = tCategory
      }
    }

    // Kelime bazlı benzerlik
    const lcwWords = lcwNormalized.split(/\s+/)
    const tWords = tNormalized.split(/\s+/)
    const commonWords = lcwWords.filter(word => tWords.includes(word))

    if (commonWords.length > 0) {
      const score = (commonWords.length / Math.max(lcwWords.length, tWords.length)) * 0.7
      if (score > bestScore) {
        bestScore = score
        bestMatch = tCategory
      }
    }
  }

  return bestMatch ? { category: bestMatch, confidence: Math.round(bestScore * 100) / 100 } : null
}
