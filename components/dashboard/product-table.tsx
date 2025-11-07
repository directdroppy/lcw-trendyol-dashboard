"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { Urun } from "@/types/product"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Eye, Upload, Loader2 } from "lucide-react"
import { toplamStokHesapla } from "@/lib/product-utils"

interface ProductTableProps {
  products: Urun[]
}

export function ProductTable({ products }: ProductTableProps) {
  const [loading, setLoading] = useState<number | null>(null)

  const getTrendyolDurumBadge = (durum: string | null) => {
    if (!durum || durum === 'beklemede') {
      return <Badge variant="outline">Beklemede</Badge>
    }
    if (durum === 'yuklendi' || durum === 'aktif') {
      return <Badge variant="default">Yüklendi</Badge>
    }
    if (durum === 'hata' || durum === 'reddedildi') {
      return <Badge variant="destructive">Hata</Badge>
    }
    return <Badge variant="secondary">{durum}</Badge>
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[80px]">Resim</TableHead>
            <TableHead>Başlık</TableHead>
            <TableHead>Kategori</TableHead>
            <TableHead>Bedenler</TableHead>
            <TableHead className="text-right">LCW Fiyat</TableHead>
            <TableHead className="text-right">Trendyol Fiyat</TableHead>
            <TableHead>Trendyol Durum</TableHead>
            <TableHead className="text-right">İşlemler</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.length === 0 ? (
            <TableRow>
              <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                Ürün bulunamadı
              </TableCell>
            </TableRow>
          ) : (
            products.map((product) => {
              const resim = Array.isArray(product.resimler) && product.resimler.length > 0
                ? product.resimler[0].url
                : null

              const toplamStok = toplamStokHesapla(product.bedenler_stok as any)
              const bedenler = product.bedenler_stok
                ? Object.entries(product.bedenler_stok as Record<string, any>)
                    .filter(([_, data]) => data.toplam_stok > 0)
                    .map(([beden]) => beden)
                : []

              return (
                <TableRow key={product.id}>
                  <TableCell>
                    {resim ? (
                      <div className="relative h-16 w-16 rounded-md overflow-hidden bg-muted">
                        <Image
                          src={resim}
                          alt={product.baslik || 'Ürün'}
                          fill
                          className="object-cover"
                          sizes="64px"
                        />
                      </div>
                    ) : (
                      <div className="h-16 w-16 rounded-md bg-muted flex items-center justify-center">
                        <span className="text-xs text-muted-foreground">Resim yok</span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="max-w-[300px]">
                      <Link
                        href={`/urunler/${product.id}`}
                        className="font-medium hover:underline line-clamp-2"
                      >
                        {product.baslik || 'Başlık bekleniyor...'}
                      </Link>
                      {product.lcw_urun_kodu && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {product.lcw_urun_kodu}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {product.kategori && product.kategori.length > 0 ? (
                      <div className="text-sm">
                        <div className="font-medium">{product.kategori[0]}</div>
                        {product.kategori.length > 1 && (
                          <div className="text-xs text-muted-foreground">
                            {product.kategori.slice(1).join(' > ')}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {bedenler.slice(0, 3).map((beden) => (
                        <Badge key={beden} variant="secondary" className="text-xs">
                          {beden}
                        </Badge>
                      ))}
                      {bedenler.length > 3 && (
                        <Badge variant="outline" className="text-xs">
                          +{bedenler.length - 3}
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Toplam: {toplamStok} adet
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    {product.lcw_fiyat ? (
                      <span className="font-medium">
                        {product.lcw_fiyat.toLocaleString('tr-TR', {
                          style: 'currency',
                          currency: 'TRY',
                        })}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {product.satis_fiyati ? (
                      <span className="font-medium text-green-600">
                        {product.satis_fiyati.toLocaleString('tr-TR', {
                          style: 'currency',
                          currency: 'TRY',
                        })}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {getTrendyolDurumBadge(product.trendyol_durum)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-2 justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                      >
                        <Link href={`/urunler/${product.id}`}>
                          <Eye className="h-4 w-4" />
                        </Link>
                      </Button>
                      {!product.trendyol_urun_id && product.baslik && (
                        <Button
                          variant="default"
                          size="sm"
                          disabled={loading === product.id}
                          onClick={() => {
                            setLoading(product.id)
                            // TODO: Trendyol'a yükleme
                          }}
                        >
                          {loading === product.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Upload className="h-4 w-4" />
                          )}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )
            })
          )}
        </TableBody>
      </Table>
    </div>
  )
}
