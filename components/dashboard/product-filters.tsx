"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Search, Filter, X } from "lucide-react"

interface ProductFiltersProps {
  kategoriler: string[]
}

export function ProductFilters({ kategoriler }: ProductFiltersProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [search, setSearch] = useState(searchParams.get('q') || '')
  const [kategori, setKategori] = useState(searchParams.get('kategori') || '')
  const [stokDurumu, setStokDurumu] = useState(searchParams.get('stok') || '')
  const [trendyolDurumu, setTrendyolDurumu] = useState(searchParams.get('trendyol') || '')
  const [detayDurumu, setDetayDurumu] = useState(searchParams.get('detay') || '')

  const applyFilters = () => {
    const params = new URLSearchParams()

    if (search) params.set('q', search)
    if (kategori) params.set('kategori', kategori)
    if (stokDurumu) params.set('stok', stokDurumu)
    if (trendyolDurumu) params.set('trendyol', trendyolDurumu)
    if (detayDurumu) params.set('detay', detayDurumu)

    router.push(`/urunler?${params.toString()}`)
  }

  const clearFilters = () => {
    setSearch('')
    setKategori('')
    setStokDurumu('')
    setTrendyolDurumu('')
    setDetayDurumu('')
    router.push('/urunler')
  }

  const activeFilterCount = [search, kategori, stokDurumu, trendyolDurumu, detayDurumu].filter(Boolean).length

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Filter className="h-5 w-5" />
              Filtreler
              {activeFilterCount > 0 && (
                <Badge variant="secondary">{activeFilterCount} aktif</Badge>
              )}
            </CardTitle>
            <CardDescription>
              Ürünleri filtrelemek için aşağıdaki seçenekleri kullanın
            </CardDescription>
          </div>
          {activeFilterCount > 0 && (
            <Button variant="outline" size="sm" onClick={clearFilters}>
              <X className="h-4 w-4 mr-2" />
              Temizle
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Arama */}
          <div className="space-y-2">
            <Label htmlFor="search">Ürün Ara</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="search"
                placeholder="Başlık veya ürün kodu..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
              />
            </div>
          </div>

          {/* Kategori */}
          <div className="space-y-2">
            <Label htmlFor="kategori">Kategori</Label>
            <Select value={kategori || "all"} onValueChange={(val) => setKategori(val === "all" ? "" : val)}>
              <SelectTrigger id="kategori">
                <SelectValue placeholder="Tüm kategoriler" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tüm kategoriler</SelectItem>
                {kategoriler.map((kat) => (
                  <SelectItem key={kat} value={kat}>
                    {kat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Stok Durumu */}
          <div className="space-y-2">
            <Label htmlFor="stok">Stok Durumu</Label>
            <Select value={stokDurumu || "all"} onValueChange={(val) => setStokDurumu(val === "all" ? "" : val)}>
              <SelectTrigger id="stok">
                <SelectValue placeholder="Hepsi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Hepsi</SelectItem>
                <SelectItem value="stoklu">Stoklu</SelectItem>
                <SelectItem value="stoksuz">Stoksuz</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Trendyol Durumu */}
          <div className="space-y-2">
            <Label htmlFor="trendyol">Trendyol Durumu</Label>
            <Select value={trendyolDurumu || "all"} onValueChange={(val) => setTrendyolDurumu(val === "all" ? "" : val)}>
              <SelectTrigger id="trendyol">
                <SelectValue placeholder="Hepsi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Hepsi</SelectItem>
                <SelectItem value="yuklendi">✅ Yüklendi</SelectItem>
                <SelectItem value="beklemede">⏳ Beklemede</SelectItem>
                <SelectItem value="aktif">🟢 Aktif</SelectItem>
                <SelectItem value="hata">❌ Hata</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Detay Durumu */}
          <div className="space-y-2">
            <Label htmlFor="detay">Detay Durumu</Label>
            <Select value={detayDurumu || "all"} onValueChange={(val) => setDetayDurumu(val === "all" ? "" : val)}>
              <SelectTrigger id="detay">
                <SelectValue placeholder="Hepsi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Hepsi</SelectItem>
                <SelectItem value="var">Detay Var</SelectItem>
                <SelectItem value="yok">Detay Yok</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Uygula Butonu */}
          <div className="flex items-end">
            <Button onClick={applyFilters} className="w-full">
              <Search className="h-4 w-4 mr-2" />
              Filtrele
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
