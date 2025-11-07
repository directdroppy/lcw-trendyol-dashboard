import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Server, Database, HardDrive, Cpu, Activity } from "lucide-react"
import { LiveLogs } from "@/components/dashboard/live-logs"
import { createClient } from "@/lib/supabase/server"

// Force dynamic rendering - no cache
export const dynamic = 'force-dynamic'
export const revalidate = 0

async function getSystemInfo() {
  const supabase = await createClient()

  // Gerçek sistem bilgilerini veritabanından çek
  const [
    { count: toplamUrun },
    { count: stokluUrun },
    { count: detayOlan },
    { data: sonUrun }
  ] = await Promise.all([
    supabase.from('urunler').select('*', { count: 'exact', head: true }),
    supabase.from('urunler').select('*', { count: 'exact', head: true }).eq('stokta_var', true),
    supabase.from('urunler').select('*', { count: 'exact', head: true }).not('baslik', 'is', null),
    supabase.from('urunler').select('created_at').order('created_at', { ascending: false }).limit(1).single()
  ])

  return {
    scraper: {
      status: "online",
      lastRun: sonUrun?.created_at || new Date().toISOString(),
      productsScraped: detayOlan || 0,
      totalUrls: toplamUrun || 0,
    },
    database: {
      status: "connected",
      totalProducts: toplamUrun || 0,
      withStock: stokluUrun || 0,
      withDetails: detayOlan || 0,
    },
    server: {
      location: "Oracle Cloud (Frankfurt)",
      ip: "129.154.240.190",
      status: "running",
    },
  }
}

export default async function AyarlarPage() {
  const systemInfo = await getSystemInfo()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Sistem Ayarları</h1>
        <p className="text-muted-foreground">
          Sistem durumu ve scraper bilgileri
        </p>
      </div>

      {/* Scraper Durumu */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Scraper Durumu
              </CardTitle>
              <CardDescription>
                Uzak sunucudaki scraper servisleri
              </CardDescription>
            </div>
            <Badge variant="default" className="bg-green-600">
              Aktif
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Toplam URL</p>
                <p className="text-2xl font-bold">
                  {systemInfo.scraper.totalUrls.toLocaleString("tr-TR")}
                </p>
              </div>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Detay Toplanan</p>
                <p className="text-2xl font-bold text-green-600">
                  {systemInfo.scraper.productsScraped.toLocaleString("tr-TR")}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">İlerleme</p>
                <p className="text-lg font-medium">
                  %{Math.round((systemInfo.scraper.productsScraped / systemInfo.scraper.totalUrls) * 100)}
                </p>
              </div>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Son Güncelleme</p>
                <p className="text-lg font-medium">
                  {new Date(systemInfo.scraper.lastRun).toLocaleString("tr-TR")}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t">
              <p className="text-sm font-medium mb-2">Aktif Scriptler:</p>
              <div className="space-y-2">
                <div className="flex items-center justify-between p-2 bg-muted rounded">
                  <span className="text-sm">fetch-product-details.js</span>
                  <Badge variant="default">Çalışıyor</Badge>
                </div>
                <div className="text-xs text-muted-foreground mt-2">
                  • 50 paralel işlem / batch<br />
                  • 50 rotating HTTP proxy<br />
                  • Sürekli çalışma modu (tüm ürünler bitene kadar)
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Database Durumu */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />
                Veritabanı
              </CardTitle>
              <CardDescription>Supabase PostgreSQL bağlantısı</CardDescription>
            </div>
            <Badge variant="default" className="bg-green-600">
              Bağlı
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Toplam Ürün</p>
              <p className="text-2xl font-bold">
                {systemInfo.database.totalProducts.toLocaleString("tr-TR")}
              </p>
            </div>
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Stoklu Ürün</p>
              <p className="text-2xl font-bold text-green-600">
                {systemInfo.database.withStock.toLocaleString("tr-TR")}
              </p>
            </div>
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Detay Toplanan</p>
              <p className="text-2xl font-bold text-blue-600">
                {systemInfo.database.withDetails.toLocaleString("tr-TR")}
              </p>
            </div>
          </div>

          <div className="mt-4 p-4 bg-muted rounded-lg">
            <p className="text-sm font-medium">Bağlantı Bilgileri</p>
            <div className="mt-2 space-y-1 text-xs text-muted-foreground">
              <p>Region: eu-central-1 (Frankfurt)</p>
              <p>Host: vdbzagtvnyombfqcrmnh.supabase.co</p>
              <p>Database: PostgreSQL 17.6.1</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sunucu Bilgileri */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Server className="h-5 w-5" />
            Sunucu Bilgileri
          </CardTitle>
          <CardDescription>Uzak sunucu (Oracle Cloud)</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Konum</p>
                <p className="font-medium">{systemInfo.server.location}</p>
              </div>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">IP Adresi</p>
                <p className="font-mono text-sm">{systemInfo.server.ip}</p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Durum</p>
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-600 animate-pulse" />
                <span className="font-medium text-green-600">
                  {systemInfo.server.status === "running" ? "Çalışıyor" : "Durduruldu"}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t">
              <p className="text-sm font-medium mb-2">SSH Erişimi:</p>
              <code className="text-xs bg-muted p-2 rounded block">
                ssh -i ssh-key.key ubuntu@{systemInfo.server.ip}
              </code>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sistem Kaynakları */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="h-5 w-5" />
            Sistem Kaynakları
          </CardTitle>
          <CardDescription>Dashboard ve scraper kaynak kullanımı</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm">Dashboard (Next.js)</span>
                <Badge variant="secondary">Lokal</Badge>
              </div>
              <div className="text-xs text-muted-foreground">
                Port: 3000 | Node.js v20+ | Turbopack
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm">Scraper (Node.js)</span>
                <Badge variant="default">Uzak Sunucu</Badge>
              </div>
              <div className="text-xs text-muted-foreground">
                50 Batch Size | Native HTTPS | 50 Webshare Proxies
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm">Veritabanı</span>
                <Badge variant="default">Cloud</Badge>
              </div>
              <div className="text-xs text-muted-foreground">
                Supabase | PostgreSQL 17 | Real-time subscriptions
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Canlı Loglar */}
      <LiveLogs />

      {/* Bilgi Notu */}
      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="pt-6">
          <p className="text-sm text-blue-900">
            <strong>Not:</strong> Scraper ayarlarını değiştirmek için uzak sunucuya SSH ile
            bağlanmanız gerekmektedir. Dashboard sadece mevcut durumu görüntüler ve
            veritabanı üzerinden işlem yapar.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
