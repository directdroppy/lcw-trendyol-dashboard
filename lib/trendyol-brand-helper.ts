/**
 * Trendyol Marka Yönetim Sistemi
 *
 * - LC Waikiki markasını Trendyol'da arar
 * - Bulamazsa generic marka kullanır
 * - Store bazlı cache sistemi
 * - Ürün başlığına DOKUNMAZ (orijinal kalır)
 */

import { createClient } from '@/lib/supabase/server'

const GENERIC_BRAND_ID = 187803 // Trendyol Generic/Markasız marka ID
const LC_WAIKIKI_BRAND_NAMES = ['LC Waikiki', 'LCW', 'LC WAIKIKI']

interface BrandCache {
  brand_name: string
  trendyol_brand_id: number
  trendyol_brand_name: string
  store_id: string | null
  created_at: string
}

/**
 * Ürün için Trendyol marka ID'sini döndürür
 *
 * Mantık:
 * 1. Store'un cache'inde LC Waikiki marka ID'si var mı kontrol et
 * 2. Varsa döndür
 * 3. Yoksa Trendyol API'de ara
 * 4. Bulursa cache'le ve döndür
 * 5. Bulamazsa generic brand döndür ve cache'le
 *
 * @param storeId - Mağaza UUID
 * @param apiKey - Trendyol API Key (arama için)
 * @param apiSecret - Trendyol API Secret (arama için)
 * @returns Brand ID (LC Waikiki veya Generic)
 */
export async function getBrandIdForProduct(
  storeId: string,
  apiKey: string,
  apiSecret: string
): Promise<{ brandId: number; brandName: string; cached: boolean }> {
  const supabase = await createClient()

  // 1. Cache kontrol (store bazlı)
  const { data: cached } = await supabase
    .from('trendyol_brand_mapping')
    .select('*')
    .eq('store_id', storeId)
    .in('lcw_brand', LC_WAIKIKI_BRAND_NAMES)
    .single()

  if (cached) {
    return {
      brandId: cached.trendyol_brand_id,
      brandName: cached.trendyol_brand_name,
      cached: true
    }
  }

  // 2. Trendyol'da ara
  console.log('🔍 Trendyol\'da LC Waikiki markası aranıyor...')

  try {
    const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')

    // Trendyol Brand API
    const response = await fetch('https://api.trendyol.com/integration/product/brands', {
      method: 'GET',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
        'User-Agent': 'LCW-Trendyol-Dashboard/1.0'
      }
    })

    if (!response.ok) {
      console.warn('⚠️ Trendyol brands API hatası, generic brand kullanılacak')
      return await saveAndReturnGenericBrand(storeId)
    }

    const data = await response.json()
    const brands = data.brands || []

    // LC Waikiki markasını ara (case-insensitive)
    const lcwBrand = brands.find((brand: any) =>
      LC_WAIKIKI_BRAND_NAMES.some(name =>
        brand.name?.toLowerCase().includes(name.toLowerCase())
      )
    )

    if (lcwBrand) {
      // ✅ LC Waikiki markası bulundu
      console.log(`✅ LC Waikiki markası bulundu! ID: ${lcwBrand.id}, Name: ${lcwBrand.name}`)

      // Cache'le
      await supabase.from('trendyol_brand_mapping').upsert({
        lcw_brand: 'LC Waikiki',
        trendyol_brand_id: lcwBrand.id,
        trendyol_brand_name: lcwBrand.name,
        store_id: storeId
      })

      return {
        brandId: lcwBrand.id,
        brandName: lcwBrand.name,
        cached: false
      }
    } else {
      // ❌ LC Waikiki markası bulunamadı - generic kullan
      console.warn('⚠️ LC Waikiki markası Trendyol\'da bulunamadı, generic brand kullanılıyor')
      return await saveAndReturnGenericBrand(storeId)
    }

  } catch (error) {
    console.error('❌ Trendyol brand API hatası:', error)
    return await saveAndReturnGenericBrand(storeId)
  }
}

/**
 * Generic brand'i cache'leyip döndürür
 */
async function saveAndReturnGenericBrand(storeId: string) {
  const supabase = await createClient()

  await supabase.from('trendyol_brand_mapping').upsert({
    lcw_brand: 'LC Waikiki',
    trendyol_brand_id: GENERIC_BRAND_ID,
    trendyol_brand_name: 'Generic Brand',
    store_id: storeId
  })

  return {
    brandId: GENERIC_BRAND_ID,
    brandName: 'Generic Brand',
    cached: false
  }
}

/**
 * Generic brand ID'sini döndürür (fallback için)
 */
export function getGenericBrandId(): number {
  return GENERIC_BRAND_ID
}
