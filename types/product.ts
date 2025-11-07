export interface Urun {
  id: number
  lcw_url: string
  lcw_urun_kodu: string | null
  baslik: string | null
  kategori: string[] | null
  renk: string | null
  cinsiyet: string | null
  bedenler_stok: BedenlerStok | null
  aciklama: string | null
  malzeme: string | null
  boy_bilgisi: string | null
  yikama_talimatlari: string | null
  urun_ozellikleri: Record<string, string> | null
  resimler: Resim[] | null
  lcw_fiyat: number | null
  liste_fiyati: number | null
  satis_fiyati: number | null
  kdv_orani: number | null
  komisyon_orani: number | null
  hedef_kar_marji: number | null
  trendyol_urun_id: string | null
  trendyol_batch_id: string | null
  trendyol_durum: TrendyolDurum | null
  trendyol_red_nedeni: string | null
  trendyol_onay_tarihi: string | null
  stokta_var: boolean | null
  trendyolde_var: boolean | null
  aktif: boolean | null
  ilk_tarama_tarihi: string | null
  son_stok_kontrolu: string | null
  son_fiyat_guncelleme: string | null
  trendyol_yuklenme_tarihi: string | null
  created_at: string | null
  updated_at: string | null
}

export interface BedenlerStok {
  [beden: string]: {
    // Scraper'dan gelen format
    stok?: number
    satin_alinabilir?: boolean
    is_allocated?: boolean
    size_id?: number
    product_id?: number
    display_order?: number
    // Eski format (opsiyonel)
    toplam_stok?: number
    magazalar?: Magaza[]
  }
}

export interface Magaza {
  magaza: string
  magaza_kod: string
  magaza_adres: string
  stok_durumu: string
  adet: number
}

export interface Resim {
  url: string
  sira: number
}

export type TrendyolDurum =
  | 'beklemede'
  | 'yuklendi'
  | 'onayda'
  | 'aktif'
  | 'reddedildi'
  | 'pasif'
  | 'hata'

export interface FiyatHesaplama {
  lcw_fiyat: number
  kdv_orani: number
  komisyon_orani: number
  kar_marji: number
  liste_fiyati: number
  komisyon_tutari: number
  hedef_kar: number
  satis_fiyati: number
  net_kar: number
}
