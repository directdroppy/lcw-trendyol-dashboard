/**
 * Trendyol ürün yükleme için yardımcı fonksiyonlar
 * Varyant sistemi, attribute mapping ve validasyon
 */

export interface BedenStok {
  stok?: number
  toplam_stok?: number
  [key: string]: any
}

export interface TrendyolAttribute {
  attributeId: number
  attributeValueId?: number
  customAttributeValue?: string
}

export interface TrendyolVariant {
  barcode: string
  title: string
  productMainId: string
  brandId: number
  categoryId: number
  quantity: number
  stockCode: string
  description: string
  currencyType: string
  listPrice: number
  salePrice: number
  vatRate: number
  cargoCompanyId: number
  images: string[] // Trendyol API: ["url1", "url2"] string array beklenir
  attributes: TrendyolAttribute[]
}

/**
 * Ürün için beden varyantları oluşturur
 * Her beden için ayrı Trendyol item döner
 */
export function createSizeVariants(
  urun: any,
  baseConfig: {
    brandId: number
    categoryId: number
    cargoCompanyId: number
    satisFiyati: number
    kdvOrani: number
  },
  sizeAttributeId?: number
): TrendyolVariant[] {
  const variants: TrendyolVariant[] = []

  // Beden stok verisi yoksa boş dön
  if (!urun.bedenler_stok || typeof urun.bedenler_stok !== 'object') {
    console.warn(`Ürün ${urun.lcw_urun_kodu}: bedenler_stok verisi yok`)
    return variants
  }

  // Görseller hazırla (Trendyol string array bekliyor)
  const images = urun.resimler?.slice(0, 5) || []
  if (images.length === 0) {
    console.warn(`Ürün ${urun.lcw_urun_kodu}: Görsel yok, atlanıyor`)
    return variants
  }

  // productMainId - varyantları gruplar (aynı olmalı)
  const productMainId = `LCW-${urun.lcw_urun_kodu?.split('-')[0] || urun.id}`

  // Her beden için ayrı varyant oluştur
  for (const [bedenAdi, bedenData] of Object.entries(urun.bedenler_stok)) {
    const bedenStok = bedenData as BedenStok
    const stok = bedenStok.stok || bedenStok.toplam_stok || 0

    // Stoğu olmayan bedenleri atla
    if (stok <= 0) {
      console.log(`Ürün ${urun.lcw_urun_kodu} - Beden ${bedenAdi}: Stok yok, atlanıyor`)
      continue
    }

    // Unique barcode oluştur (her beden için farklı)
    const barcode = `${urun.lcw_urun_kodu}-${bedenAdi}`.toUpperCase()

    // Attributes array oluştur
    const attributes: TrendyolAttribute[] = []

    // Eğer beden attribute ID'si verilmişse ekle
    if (sizeAttributeId) {
      attributes.push({
        attributeId: sizeAttributeId,
        customAttributeValue: bedenAdi
      })
    }

    variants.push({
      barcode,
      title: urun.baslik,
      productMainId, // AYNI - varyantları gruplar
      brandId: baseConfig.brandId,
      categoryId: baseConfig.categoryId,
      quantity: stok,
      stockCode: barcode,
      description: urun.aciklama || urun.baslik,
      currencyType: 'TRY',
      listPrice: baseConfig.satisFiyati,
      salePrice: baseConfig.satisFiyati,
      vatRate: Math.round(baseConfig.kdvOrani),
      cargoCompanyId: baseConfig.cargoCompanyId,
      images,
      attributes
    })
  }

  return variants
}

/**
 * Batch'leri böler (Trendyol max 1000 item/request)
 */
export function chunkArray<T>(array: T[], chunkSize: number = 1000): T[][] {
  const chunks: T[][] = []
  for (let i = 0; i < array.length; i += chunkSize) {
    chunks.push(array.slice(i, i + chunkSize))
  }
  return chunks
}

/**
 * Attribute mapping - kategori özelliklerine göre
 */
export function mapProductAttributes(
  urun: any,
  categoryAttributes: any[]
): TrendyolAttribute[] {
  const attributes: TrendyolAttribute[] = []

  // Renk attribute'u bul ve ekle
  const colorAttr = categoryAttributes.find((attr: any) =>
    attr.attribute?.name?.toLowerCase().includes('renk') ||
    attr.attribute?.name?.toLowerCase().includes('color')
  )

  if (colorAttr && urun.renk) {
    attributes.push({
      attributeId: colorAttr.attribute.id,
      customAttributeValue: urun.renk
    })
  }

  // Materyal attribute'u bul ve ekle
  const materialAttr = categoryAttributes.find((attr: any) =>
    attr.attribute?.name?.toLowerCase().includes('materyal') ||
    attr.attribute?.name?.toLowerCase().includes('material')
  )

  if (materialAttr && urun.materyal) {
    attributes.push({
      attributeId: materialAttr.attribute.id,
      customAttributeValue: urun.materyal
    })
  }

  return attributes
}

/**
 * Beden attribute ID'sini kategori attribute'larından bulur
 */
export function findSizeAttributeId(categoryAttributes: any[]): number | undefined {
  const sizeAttr = categoryAttributes.find((attr: any) =>
    attr.attribute?.name?.toLowerCase().includes('beden') ||
    attr.attribute?.name?.toLowerCase().includes('size')
  )
  return sizeAttr?.attribute?.id
}

/**
 * Ürün validasyonu - Trendyol'a gönderilebilir mi?
 */
export function validateProduct(urun: any): { valid: boolean; error?: string } {
  if (!urun.baslik) {
    return { valid: false, error: 'Başlık eksik' }
  }

  if (!urun.lcw_fiyat || urun.lcw_fiyat <= 0) {
    return { valid: false, error: 'Geçersiz fiyat' }
  }

  if (!urun.resimler || urun.resimler.length === 0) {
    return { valid: false, error: 'Görsel yok' }
  }

  if (!urun.bedenler_stok || Object.keys(urun.bedenler_stok).length === 0) {
    return { valid: false, error: 'Beden bilgisi yok' }
  }

  return { valid: true }
}
