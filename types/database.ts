export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      urunler: {
        Row: {
          id: number
          lcw_url: string
          lcw_urun_kodu: string | null
          baslik: string | null
          kategori: string[] | null
          renk: string | null
          cinsiyet: string | null
          bedenler_stok: Json | null
          aciklama: string | null
          malzeme: string | null
          boy_bilgisi: string | null
          yikama_talimatlari: string | null
          urun_ozellikleri: Json | null
          resimler: Json | null
          lcw_fiyat: number | null
          liste_fiyati: number | null
          satis_fiyati: number | null
          kdv_orani: number | null
          komisyon_orani: number | null
          hedef_kar_marji: number | null
          trendyol_urun_id: string | null
          trendyol_batch_id: string | null
          trendyol_durum: string | null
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
        Insert: {
          id?: number
          lcw_url: string
          lcw_urun_kodu?: string | null
          baslik?: string | null
          kategori?: string[] | null
          renk?: string | null
          cinsiyet?: string | null
          bedenler_stok?: Json | null
          aciklama?: string | null
          malzeme?: string | null
          boy_bilgisi?: string | null
          yikama_talimatlari?: string | null
          urun_ozellikleri?: Json | null
          resimler?: Json | null
          lcw_fiyat?: number | null
          liste_fiyati?: number | null
          satis_fiyati?: number | null
          kdv_orani?: number | null
          komisyon_orani?: number | null
          hedef_kar_marji?: number | null
          trendyol_urun_id?: string | null
          trendyol_batch_id?: string | null
          trendyol_durum?: string | null
          trendyol_red_nedeni?: string | null
          trendyol_onay_tarihi?: string | null
          stokta_var?: boolean | null
          trendyolde_var?: boolean | null
          aktif?: boolean | null
          ilk_tarama_tarihi?: string | null
          son_stok_kontrolu?: string | null
          son_fiyat_guncelleme?: string | null
          trendyol_yuklenme_tarihi?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: number
          lcw_url?: string
          lcw_urun_kodu?: string | null
          baslik?: string | null
          kategori?: string[] | null
          renk?: string | null
          cinsiyet?: string | null
          bedenler_stok?: Json | null
          aciklama?: string | null
          malzeme?: string | null
          boy_bilgisi?: string | null
          yikama_talimatlari?: string | null
          urun_ozellikleri?: Json | null
          resimler?: Json | null
          lcw_fiyat?: number | null
          liste_fiyati?: number | null
          satis_fiyati?: number | null
          kdv_orani?: number | null
          komisyon_orani?: number | null
          hedef_kar_marji?: number | null
          trendyol_urun_id?: string | null
          trendyol_batch_id?: string | null
          trendyol_durum?: string | null
          trendyol_red_nedeni?: string | null
          trendyol_onay_tarihi?: string | null
          stokta_var?: boolean | null
          trendyolde_var?: boolean | null
          aktif?: boolean | null
          ilk_tarama_tarihi?: string | null
          son_stok_kontrolu?: string | null
          son_fiyat_guncelleme?: string | null
          trendyol_yuklenme_tarihi?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
      }
      kategori_komisyon: {
        Row: {
          id: number
          kategori_adi: string
          komisyon_orani: number
          aktif: boolean | null
          created_at: string | null
          updated_at: string | null
        }
      }
    }
  }
}
