'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { RefreshCw, ChevronLeft, ChevronRight, Search, Loader2 } from 'lucide-react'
import { useTrendyolAPI } from '@/lib/api-client'

interface TrendyolProduct {
  barcode: string
  title: string
  productMainId: string
  brandId: number
  categoryId: number
  quantity: number
  salePrice: number
  listPrice: number
  approved: boolean
  images?: { url: string }[]
  attributes?: any[]
}

interface PaginationInfo {
  page: number
  size: number
  totalElements: number
  totalPages: number
  currentElements: number
}

export function TrendyolInventoryTable() {
  const api = useTrendyolAPI()
  const [products, setProducts] = useState<TrendyolProduct[]>([])
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 0,
    size: 50,
    totalElements: 0,
    totalPages: 0,
    currentElements: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filters
  const [approvedFilter, setApprovedFilter] = useState<string>('all')
  const [barcodeSearch, setBarcodeSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')

  const fetchProducts = async (page: number = 0) => {
    const storeId = api.getStoreId()

    if (!storeId) {
      setError('Lütfen bir mağaza seçin')
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams({
        page: page.toString(),
        size: pagination.size.toString(),
      })

      if (approvedFilter !== 'all') {
        params.append('approved', approvedFilter)
      }

      if (barcodeSearch) {
        params.append('barcode', barcodeSearch)
      }

      const result = await api.get(`/products?${params.toString()}`)

      if (result.success) {
        setProducts(result.data?.products || [])
        setPagination(result.data?.pagination || pagination)
      } else {
        setError(result.error || 'Ürünler yüklenemedi')
      }
    } catch (err) {
      setError('Bir hata oluştu')
      console.error('Fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (api.getStoreId()) {
      fetchProducts(0)
    }
  }, [approvedFilter, barcodeSearch, api.getStoreId()])

  const handleSearch = () => {
    setBarcodeSearch(searchInput)
  }

  const handlePageChange = (newPage: number) => {
    if (newPage >= 0 && newPage < pagination.totalPages) {
      fetchProducts(newPage)
    }
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filtreler</CardTitle>
          <CardDescription>Trendyol envanterinde arama yapın</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label>Onay Durumu</Label>
              <Select value={approvedFilter} onValueChange={setApprovedFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Tümü" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tümü</SelectItem>
                  <SelectItem value="true">Onaylı</SelectItem>
                  <SelectItem value="false">Onay Bekliyor</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label>Barkod Ara</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="Barkod giriniz..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleSearch()
                    }
                  }}
                />
                <Button onClick={handleSearch} variant="secondary">
                  <Search className="h-4 w-4 mr-2" />
                  Ara
                </Button>
                {barcodeSearch && (
                  <Button
                    onClick={() => {
                      setSearchInput('')
                      setBarcodeSearch('')
                    }}
                    variant="outline"
                  >
                    Temizle
                  </Button>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Toplam Ürün</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pagination.totalElements}</div>
            <p className="text-xs text-muted-foreground">Trendyol envanterinde</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Sayfa</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {pagination.page + 1} / {pagination.totalPages}
            </div>
            <p className="text-xs text-muted-foreground">Toplam sayfa sayısı</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Bu Sayfada</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pagination.currentElements}</div>
            <p className="text-xs text-muted-foreground">Ürün gösteriliyor</p>
          </CardContent>
        </Card>
      </div>

      {/* Products Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Trendyol Ürünleri</CardTitle>
              <CardDescription>
                Trendyol API'den çekilen gerçek envanter verileri
              </CardDescription>
            </div>
            <Button
              onClick={() => fetchProducts(pagination.page)}
              variant="outline"
              size="sm"
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="text-center py-8">
              <p className="text-destructive">{error}</p>
              <Button onClick={() => fetchProducts(0)} className="mt-4">
                Tekrar Dene
              </Button>
            </div>
          ) : loading ? (
            <div className="text-center py-8">
              <Loader2 className="h-8 w-8 animate-spin mx-auto" />
              <p className="text-muted-foreground mt-4">Ürünler yükleniyor...</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Barkod</TableHead>
                    <TableHead>Başlık</TableHead>
                    <TableHead>Product Main ID</TableHead>
                    <TableHead>Kategori ID</TableHead>
                    <TableHead>Fiyat</TableHead>
                    <TableHead>Stok</TableHead>
                    <TableHead>Durum</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8">
                        <p className="text-muted-foreground">
                          {barcodeSearch
                            ? 'Bu barkoda sahip ürün bulunamadı'
                            : 'Trendyol envanterinde ürün bulunamadı'}
                        </p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    products.map((product, index) => (
                      <TableRow key={`${product.barcode}-${index}`}>
                        <TableCell className="font-mono text-sm">
                          {product.barcode}
                        </TableCell>
                        <TableCell className="max-w-[300px]">
                          <div className="line-clamp-2">{product.title}</div>
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {product.productMainId}
                        </TableCell>
                        <TableCell>{product.categoryId}</TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="font-medium">
                              {product.salePrice?.toLocaleString('tr-TR', {
                                style: 'currency',
                                currency: 'TRY',
                              })}
                            </div>
                            {product.listPrice !== product.salePrice && (
                              <div className="text-xs text-muted-foreground line-through">
                                {product.listPrice?.toLocaleString('tr-TR', {
                                  style: 'currency',
                                  currency: 'TRY',
                                })}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={product.quantity > 0 ? 'default' : 'secondary'}>
                            {product.quantity} adet
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {product.approved ? (
                            <Badge variant="default" className="bg-green-600">
                              Onaylı
                            </Badge>
                          ) : (
                            <Badge variant="secondary">Onay Bekliyor</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <div className="text-sm text-muted-foreground">
                    Toplam {pagination.totalElements} ürün bulundu
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePageChange(pagination.page - 1)}
                      disabled={pagination.page === 0 || loading}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Önceki
                    </Button>
                    <div className="text-sm font-medium">
                      Sayfa {pagination.page + 1} / {pagination.totalPages}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePageChange(pagination.page + 1)}
                      disabled={pagination.page >= pagination.totalPages - 1 || loading}
                    >
                      Sonraki
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
