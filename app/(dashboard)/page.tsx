import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Package, PackageCheck, Upload, ShoppingCart, TrendingUp } from "lucide-react"
import { createClient } from "@/lib/supabase/server"

// Force dynamic rendering - no cache
export const dynamic = 'force-dynamic'
export const revalidate = 0

async function getDashboardStats() {
  const supabase = await createClient()

  // Toplam ürün sayısı
  const { count: toplamUrun } = await supabase
    .from('urunler')
    .select('*', { count: 'exact', head: true })

  // Stoklu ürün sayısı
  const { count: stokluUrun } = await supabase
    .from('urunler')
    .select('*', { count: 'exact', head: true })
    .eq('stokta_var', true)

  // Trendyol'a yüklenen ürün sayısı
  const { count: trendyoldeVar } = await supabase
    .from('urunler')
    .select('*', { count: 'exact', head: true })
    .not('trendyol_urun_id', 'is', null)

  // Detayı olan ürünler
  const { count: detayOlan } = await supabase
    .from('urunler')
    .select('*', { count: 'exact', head: true })
    .not('baslik', 'is', null)

  // Kategorilere göre dağılım - PostgreSQL fonksiyonu ile tek sorguda
  const { data: kategoriData } = await supabase
    .rpc('get_kategori_dagilim')

  const kategoriDagilim: Record<string, number> = {}
  kategoriData?.forEach((item: any) => {
    kategoriDagilim[item.kategori] = Number(item.sayi)
  })

  return {
    toplamUrun: toplamUrun || 0,
    stokluUrun: stokluUrun || 0,
    trendyoldeVar: trendyoldeVar || 0,
    detayOlan: detayOlan || 0,
    kategoriDagilim,
  }
}

export default async function DashboardPage() {
  const stats = await getDashboardStats()

  const statCards = [
    {
      title: "Toplam Ürün",
      value: stats.toplamUrun.toLocaleString('tr-TR'),
      icon: Package,
      description: "Sistemde kayıtlı ürün",
    },
    {
      title: "Stoklu Ürün",
      value: stats.stokluUrun.toLocaleString('tr-TR'),
      icon: PackageCheck,
      description: "LC Waikiki'de stokta",
      change: `%${Math.round((stats.stokluUrun / stats.toplamUrun) * 100)} online stokta`,
    },
    {
      title: "Detay Toplanan",
      value: stats.detayOlan.toLocaleString('tr-TR'),
      icon: TrendingUp,
      description: "Detayı hazır ürün",
      change: `%${Math.round((stats.detayOlan / stats.toplamUrun) * 100)} tamamlandı`,
    },
    {
      title: "Trendyol'da",
      value: stats.trendyoldeVar.toLocaleString('tr-TR'),
      icon: Upload,
      description: "Yüklenmiş ürün",
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          LC Waikiki ürünlerinizin genel durumu
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <Card key={card.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
              <card.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{card.value}</div>
              <p className="text-xs text-muted-foreground">
                {card.description}
              </p>
              {card.change && (
                <p className="text-xs text-green-600 mt-1">{card.change}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Kategori Dağılımı</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {Object.entries(stats.kategoriDagilim)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 10)
                .map(([kategori, sayi]) => (
                  <div key={kategori} className="flex items-center justify-between">
                    <span className="text-sm">{kategori}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-32 bg-secondary rounded-full h-2">
                        <div
                          className="bg-primary h-2 rounded-full"
                          style={{
                            width: `${(sayi / stats.stokluUrun) * 100}%`,
                          }}
                        />
                      </div>
                      <span className="text-sm font-medium w-12 text-right">
                        {sayi}
                      </span>
                    </div>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sistem Durumu</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm">Scraper Durumu</span>
                <span className="text-sm font-medium text-green-600">Aktif</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Database Bağlantısı</span>
                <span className="text-sm font-medium text-green-600">Bağlı</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Trendyol API</span>
                <span className="text-sm font-medium text-yellow-600">Test Modu</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
