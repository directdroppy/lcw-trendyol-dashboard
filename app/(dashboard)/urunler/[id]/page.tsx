import { notFound } from "next/navigation"
import Image from "next/image"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ExternalLink, Upload, DollarSign } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { Urun, BedenlerStok } from "@/types/product"
import { hesaplaFiyatDinamik } from "@/lib/price-calculator"

async function getProduct(id: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('urunler')
    .select('*')
    .eq('id', id)
    .single()

  if (error || !data) {
    return null
  }

  return data as Urun
}

// HTML etiketlerini temizle ve düz metin döndür
function stripHtml(html: string | null): string | null {
  if (!html) return null
  return html
    .replace(/<li>/gi, '\n• ')      // <li> etiketlerini bullet point'e çevir
    .replace(/<\/li>/gi, '')        // Kapanış etiketlerini kaldır
    .replace(/<br\s*\/?>/gi, '\n')  // <br> etiketlerini yeni satıra çevir
    .replace(/<[^>]*>/g, '')        // Diğer tüm HTML etiketlerini kaldır
    .replace(/\n\s*\n/g, '\n')      // Birden fazla boş satırı tek satıra indir
    .replace(/\s+/g, ' ')           // Birden fazla boşluğu tek boşluğa indir
    .trim()                         // Baştaki ve sondaki boşlukları kaldır
}

export default async function UrunDetayPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const product = await getProduct(id)

  if (!product) {
    notFound()
  }

  const resimler = Array.isArray(product.resimler) ? product.resimler : []
  const bedenler = product.bedenler_stok as BedenlerStok | null

  // Fiyat hesaplaması - Dinamik fiyat aralığına göre
  const fiyat = product.lcw_fiyat
    ? await hesaplaFiyatDinamik(product.lcw_fiyat)
    : null

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {product.baslik || 'Ürün Detayı'}
          </h1>
          {product.lcw_urun_kodu && (
            <p className="text-muted-foreground mt-1">
              Ürün Kodu: {product.lcw_urun_kodu}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href={product.lcw_url} target="_blank">
              <ExternalLink className="h-4 w-4 mr-2" />
              LC Waikiki'de Gör
            </Link>
          </Button>
          {!product.trendyol_urun_id && product.baslik && (
            <Button>
              <Upload className="h-4 w-4 mr-2" />
              Trendyol'a Yükle
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Sol Panel - Resimler */}
        <div className="md:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Ürün Görselleri</CardTitle>
            </CardHeader>
            <CardContent>
              {resimler.length > 0 ? (
                <div className="space-y-4">
                  <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-muted">
                    <Image
                      src={resimler[0].url}
                      alt={product.baslik || 'Ürün'}
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 100vw, 33vw"
                      priority
                    />
                  </div>
                  {resimler.length > 1 && (
                    <div className="grid grid-cols-4 gap-2">
                      {resimler.slice(1, 5).map((resim, idx) => (
                        <div
                          key={idx}
                          className="relative aspect-square rounded-md overflow-hidden bg-muted"
                        >
                          <Image
                            src={resim.url}
                            alt={`${product.baslik} - ${idx + 2}`}
                            fill
                            className="object-cover"
                            sizes="80px"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                  {resimler.length > 5 && (
                    <p className="text-sm text-muted-foreground text-center">
                      +{resimler.length - 5} resim daha
                    </p>
                  )}
                </div>
              ) : (
                <div className="aspect-square w-full rounded-lg bg-muted flex items-center justify-center">
                  <p className="text-muted-foreground">Resim yok</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sağ Panel - Detaylar */}
        <div className="md:col-span-2 space-y-6">
          {/* Temel Bilgiler */}
          <Card>
            <CardHeader>
              <CardTitle>Temel Bilgiler</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {product.kategori && product.kategori.length > 0 && (
                <div>
                  <span className="text-sm font-medium">Kategori:</span>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {product.kategori.map((kat, idx) => (
                      <Badge key={idx} variant="secondary">
                        {kat}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {product.renk && (
                <div>
                  <span className="text-sm font-medium">Renk:</span>
                  <p className="mt-1">{product.renk}</p>
                </div>
              )}

              {product.cinsiyet && (
                <div>
                  <span className="text-sm font-medium">Cinsiyet:</span>
                  <p className="mt-1">{product.cinsiyet}</p>
                </div>
              )}

              {product.aciklama && (
                <div>
                  <span className="text-sm font-medium">Açıklama:</span>
                  <p className="mt-1 text-sm whitespace-pre-line">{stripHtml(product.aciklama)}</p>
                </div>
              )}

              {product.malzeme && (
                <div>
                  <span className="text-sm font-medium">Malzeme:</span>
                  <p className="mt-1 text-sm">{product.malzeme}</p>
                </div>
              )}

              {product.boy_bilgisi && (
                <div>
                  <span className="text-sm font-medium">Boy Bilgisi:</span>
                  <p className="mt-1 text-sm">{product.boy_bilgisi}</p>
                </div>
              )}

              {product.yikama_talimatlari && (
                <div>
                  <span className="text-sm font-medium">Yıkama Talimatları:</span>
                  <p className="mt-1 text-sm">{product.yikama_talimatlari}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Fiyat Bilgileri */}
          {fiyat && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5" />
                  Fiyatlandırma
                </CardTitle>
                <CardDescription>
                  Kar marjı ve komisyon hesaplaması
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">LC Waikiki Fiyatı</p>
                    <p className="text-lg font-semibold">
                      {fiyat.lcw_fiyat.toLocaleString('tr-TR', {
                        style: 'currency',
                        currency: 'TRY',
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">KDV (%{fiyat.kdv_orani})</p>
                    <p className="text-lg font-semibold">
                      {(fiyat.liste_fiyati - fiyat.lcw_fiyat).toLocaleString('tr-TR', {
                        style: 'currency',
                        currency: 'TRY',
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Komisyon (%{fiyat.komisyon_orani})
                    </p>
                    <p className="text-lg font-semibold text-red-600">
                      {fiyat.komisyon_tutari.toLocaleString('tr-TR', {
                        style: 'currency',
                        currency: 'TRY',
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Hedef Kar (%{fiyat.kar_marji})
                    </p>
                    <p className="text-lg font-semibold text-green-600">
                      {fiyat.hedef_kar.toLocaleString('tr-TR', {
                        style: 'currency',
                        currency: 'TRY',
                      })}
                    </p>
                  </div>
                </div>
                <Separator className="my-4" />
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-sm text-muted-foreground">Trendyol Satış Fiyatı</p>
                    <p className="text-2xl font-bold text-green-600">
                      {fiyat.satis_fiyati.toLocaleString('tr-TR', {
                        style: 'currency',
                        currency: 'TRY',
                      })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">Net Kar</p>
                    <p className="text-2xl font-bold">
                      {fiyat.net_kar.toLocaleString('tr-TR', {
                        style: 'currency',
                        currency: 'TRY',
                      })}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Beden ve Stok Bilgileri */}
          {bedenler && Object.keys(bedenler).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Beden ve Stok Durumu</CardTitle>
                <CardDescription>
                  LC Waikiki stok bilgileri
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Beden</TableHead>
                      <TableHead>Stok Adedi</TableHead>
                      <TableHead>Satın Alınabilir</TableHead>
                      <TableHead>Durum</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.entries(bedenler)
                      .filter(([_, data]) => {
                        const stok = data.stok || data.toplam_stok || 0
                        return stok > 0
                      })
                      .sort(([, a], [, b]) => {
                        const stokA = a.display_order || 0
                        const stokB = b.display_order || 0
                        return stokA - stokB
                      })
                      .map(([beden, data]) => {
                        const stok = data.stok || data.toplam_stok || 0
                        return (
                          <TableRow key={beden}>
                            <TableCell className="font-medium text-lg">{beden}</TableCell>
                            <TableCell>
                              <Badge variant={stok > 5 ? "default" : "secondary"} className="text-sm">
                                {stok} adet
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {data.satin_alinabilir ? (
                                <Badge variant="default" className="bg-green-600">
                                  ✓ Evet
                                </Badge>
                              ) : (
                                <Badge variant="secondary">
                                  ✗ Hayır
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {data.is_allocated ? "Allocated" : "Available"}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
