"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { useRouter } from "next/navigation"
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
import { Checkbox } from "@/components/ui/checkbox"
import { Eye, Upload, Loader2, CheckCircle2, XCircle, Clock } from "lucide-react"
import { toplamStokHesapla } from "@/lib/product-utils"
import { useTrendyolAPI } from "@/lib/api-client"
import { toast } from "sonner"

interface ProductTableAdvancedProps {
  products: Urun[]
  onSelectionChange?: (selectedIds: number[]) => void
}

export function ProductTableAdvanced({ products, onSelectionChange }: ProductTableAdvancedProps) {
  const router = useRouter()
  const api = useTrendyolAPI()
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [loading, setLoading] = useState<number | null>(null)
  const [bulkLoading, setBulkLoading] = useState(false)

  const toggleSelection = (id: number) => {
    setSelectedIds((prev) => {
      const newSelection = prev.includes(id)
        ? prev.filter((i) => i !== id)
        : [...prev, id]
      onSelectionChange?.(newSelection)
      return newSelection
    })
  }

  const toggleAll = () => {
    if (selectedIds.length === products.length) {
      setSelectedIds([])
      onSelectionChange?.([])
    } else {
      const allIds = products.map((p) => p.id)
      setSelectedIds(allIds)
      onSelectionChange?.(allIds)
    }
  }

  const getTrendyolDurumBadge = (product: Urun) => {
    if (product.trendyol_urun_id) {
      if (product.trendyol_durum === 'aktif') {
        return (
          <Badge variant="default" className="gap-1">
            <CheckCircle2 className="h-3 w-3" />
            Trendyol'da
          </Badge>
        )
      }
      return (
        <Badge variant="secondary" className="gap-1">
          <Clock className="h-3 w-3" />
          Yüklendi
        </Badge>
      )
    }
    if (!product.baslik) {
      return (
        <Badge variant="outline" className="gap-1">
          <Clock className="h-3 w-3" />
          Detay Bekleniyor
        </Badge>
      )
    }
    return (
      <Badge variant="outline" className="gap-1">
        <XCircle className="h-3 w-3" />
        Yüklenmedi
      </Badge>
    )
  }

  // Tek ürün yükleme
  const handleSingleUpload = async (productId: number) => {
    setLoading(productId)
    const toastId = toast.loading("Ürün Trendyol'a yükleniyor...")

    try {
      const result = await api.post('/smart-upload', {
        urunIds: [productId],
        dryRun: false
      })

      if (result.success) {
        const summary = result.data?.summary || {}

        if (summary.uploaded > 0) {
          toast.success('Ürün başarıyla yüklendi!', { id: toastId })
          router.refresh() // Sayfayı yenile
        } else {
          const details = result.data?.details?.[0]
          toast.error(details?.error || 'Ürün yüklenemedi', { id: toastId })
        }
      } else {
        toast.error(result.error || 'Yükleme başarısız', { id: toastId })
      }
    } catch (error) {
      toast.error('Bir hata oluştu', { id: toastId })
      console.error('Upload error:', error)
    } finally {
      setLoading(null)
    }
  }

  // Toplu yükleme
  const handleBulkUpload = async () => {
    if (selectedIds.length === 0) {
      toast.error('Lütfen en az bir ürün seçin')
      return
    }

    setBulkLoading(true)
    const toastId = toast.loading(`${selectedIds.length} ürün Trendyol'a yükleniyor...`)

    try {
      const result = await api.post('/smart-upload', {
        urunIds: selectedIds,
        dryRun: false
      })

      if (result.success) {
        const summary = result.data?.summary || {}

        if (summary.uploaded > 0) {
          toast.success(
            `✅ ${summary.uploaded} ürün başarıyla yüklendi!${summary.failed > 0 ? ` (${summary.failed} başarısız)` : ''}`,
            { id: toastId }
          )
          setSelectedIds([]) // Seçimleri temizle
          router.refresh() // Sayfayı yenile
        } else {
          toast.error('Hiçbir ürün yüklenemedi', { id: toastId })
        }
      } else {
        toast.error(result.error || 'Yükleme başarısız', { id: toastId })
      }
    } catch (error) {
      toast.error('Bir hata oluştu', { id: toastId })
      console.error('Bulk upload error:', error)
    } finally {
      setBulkLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      {selectedIds.length > 0 && (
        <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
          <span className="font-medium">{selectedIds.length} ürün seçildi</span>
          <Button
            size="sm"
            variant="default"
            onClick={handleBulkUpload}
            disabled={bulkLoading}
          >
            {bulkLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Yükleniyor...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 mr-2" />
                Seçilenleri Trendyol'a Yükle
              </>
            )}
          </Button>
        </div>
      )}

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px]">
                <Checkbox
                  checked={selectedIds.length === products.length && products.length > 0}
                  onCheckedChange={toggleAll}
                />
              </TableHead>
              <TableHead className="w-[80px]">Resim</TableHead>
              <TableHead>Başlık</TableHead>
              <TableHead>Kategori</TableHead>
              <TableHead>Bedenler</TableHead>
              <TableHead className="text-right">LCW Fiyat</TableHead>
              <TableHead className="text-right">Trendyol Fiyat</TableHead>
              <TableHead>Durum</TableHead>
              <TableHead className="text-right">İşlemler</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                  Ürün bulunamadı
                </TableCell>
              </TableRow>
            ) : (
              products.map((product) => {
                const resim = Array.isArray(product.resimler) && product.resimler.length > 0
                  ? product.resimler[0].url
                  : null

                // Toplam stok hesapla
                let toplamStok = 0
                const bedenler = product.bedenler_stok
                  ? Object.entries(product.bedenler_stok as Record<string, any>)
                      .filter(([_, data]) => {
                        const stok = data.stok || data.toplam_stok || 0
                        toplamStok += stok
                        return stok > 0
                      })
                      .map(([beden]) => beden)
                  : []

                const isSelected = selectedIds.includes(product.id)

                return (
                  <TableRow key={product.id} className={isSelected ? "bg-muted/50" : ""}>
                    <TableCell>
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => toggleSelection(product.id)}
                      />
                    </TableCell>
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
                              {product.kategori.slice(1, 2).join(' > ')}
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
                        <div className="space-y-1">
                          <div className="font-medium text-green-600">
                            {product.satis_fiyati.toLocaleString('tr-TR', {
                              style: 'currency',
                              currency: 'TRY',
                            })}
                          </div>
                          {(product as any).kar_marji_yuzdesi && (
                            <Badge variant="secondary" className="text-xs">
                              %{(product as any).kar_marji_yuzdesi.toFixed(0)} kar
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {getTrendyolDurumBadge(product)}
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
                            disabled={loading === product.id || bulkLoading}
                            onClick={() => handleSingleUpload(product.id)}
                            title="Bu ürünü Trendyol'a yükle"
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
    </div>
  )
}
