import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Package } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import Link from "next/link"

async function getKategoriler() {
  const supabase = await createClient()

  // PostgreSQL fonksiyonu ile tek sorguda kategori istatistikleri
  const { data } = await supabase
    .rpc('get_kategori_stats')

  return data?.map((item: any) => ({
    name: item.kategori,
    count: Number(item.urun_sayisi),
    avgPrice: Number(item.ortalama_fiyat) || 0,
    totalPrice: 0, // Artık kullanmıyoruz
  })) || []
}

export default async function KategorilerPage() {
  const kategoriler = await getKategoriler()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Kategoriler</h1>
        <p className="text-muted-foreground">
          Ürünlerin kategori bazlı dağılımı
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {kategoriler.map(kategori => (
          <Card key={kategori.name}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                {kategori.name}
              </CardTitle>
              <CardDescription>
                {kategori.count} ürün
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Ürün Sayısı</p>
                  <p className="text-2xl font-bold">{kategori.count}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Ort. Fiyat</p>
                  <p className="text-2xl font-bold">
                    {kategori.avgPrice.toLocaleString('tr-TR', {
                      style: 'currency',
                      currency: 'TRY',
                      maximumFractionDigits: 0,
                    })}
                  </p>
                </div>
              </div>
              <Button variant="outline" className="w-full" asChild>
                <Link href={`/urunler?kategori=${encodeURIComponent(kategori.name)}`}>
                  Ürünleri Görüntüle
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
