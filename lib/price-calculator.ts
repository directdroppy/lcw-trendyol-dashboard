import { FiyatHesaplama } from '@/types/product'

/**
 * Fiyat aralığına göre dinamik kar marjı ile fiyat hesaplar
 * SADECE SERVER-SIDE'DAN ÇAĞRILMALI
 * @param lcw_fiyat LC Waikiki ürün fiyatı
 * @returns Hesaplanmış fiyat bilgileri
 */
export async function hesaplaFiyatDinamik(lcw_fiyat: number): Promise<FiyatHesaplama> {
  // Dynamic import to avoid bundling server code in client
  const { createClient } = await import('./supabase/server')
  const supabase = await createClient()

  // Veritabanından fiyat aralığına uygun kar marjını çek
  const { data, error } = await supabase
    .rpc('get_kar_marji_by_fiyat', { p_fiyat: lcw_fiyat })
    .single()

  if (error || !data) {
    // Hata durumunda varsayılan değerlerle hesapla
    console.error('Kar marjı alınamadı, varsayılan değerler kullanılıyor:', error)
    return hesaplaFiyat(lcw_fiyat)
  }

  // Veritabanından gelen değerler (decimal formatında 0.25 = %25)
  const kdv_orani = Number(data.kdv_orani) * 100 // 0.20 -> 20
  const komisyon_orani = Number(data.komisyon_orani) * 100 // 0.16 -> 16
  const kar_marji = Number(data.kar_marji) * 100 // 0.25 -> 25

  return hesaplaFiyat(lcw_fiyat, kdv_orani, komisyon_orani, kar_marji)
}

/**
 * Manuel olarak belirtilen değerlerle fiyat hesaplar
 * @param lcw_fiyat LC Waikiki ürün fiyatı
 * @param kdv_orani KDV oranı (yüzde olarak, örn: 20 = %20)
 * @param komisyon_orani Trendyol komisyon oranı (yüzde olarak, örn: 15 = %15)
 * @param kar_marji Hedef kar marjı (yüzde olarak, örn: 30 = %30)
 * @returns Hesaplanmış fiyat bilgileri
 */
export function hesaplaFiyat(
  lcw_fiyat: number,
  kdv_orani: number = 20,
  komisyon_orani: number = 15,
  kar_marji: number = 30
): FiyatHesaplama {
  // Liste Fiyatı = LC Waikiki Fiyat + (LC Waikiki Fiyat × KDV/100)
  const liste_fiyati = lcw_fiyat + (lcw_fiyat * kdv_orani) / 100

  // Komisyon Tutarı = Liste Fiyatı × (Komisyon Oranı/100)
  const komisyon_tutari = (liste_fiyati * komisyon_orani) / 100

  // Hedef Kar = Liste Fiyatı × (Kar Marjı/100)
  const hedef_kar = (liste_fiyati * kar_marji) / 100

  // Satış Fiyatı = Liste Fiyatı + Komisyon Tutarı + Hedef Kar
  const satis_fiyati = liste_fiyati + komisyon_tutari + hedef_kar

  // Net Kar = Satış Fiyatı - Liste Fiyatı - Komisyon Tutarı
  const net_kar = satis_fiyati - liste_fiyati - komisyon_tutari

  return {
    lcw_fiyat,
    kdv_orani,
    komisyon_orani,
    kar_marji,
    liste_fiyati: Number(liste_fiyati.toFixed(2)),
    komisyon_tutari: Number(komisyon_tutari.toFixed(2)),
    hedef_kar: Number(hedef_kar.toFixed(2)),
    satis_fiyati: Number(satis_fiyati.toFixed(2)),
    net_kar: Number(net_kar.toFixed(2)),
  }
}
