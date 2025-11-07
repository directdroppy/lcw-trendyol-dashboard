"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Progress } from "@/components/ui/progress"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Upload,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  XCircle
} from "lucide-react"
import { toast } from "sonner"
import { toplamStokHesapla } from "@/lib/product-utils"
import { useTrendyolAPI } from "@/lib/api-client"
import { useStore } from "@/contexts/StoreContext"

export default function TopluYuklePage() {
  const api = useTrendyolAPI()
  const { selectedStoreId } = useStore()

  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [selectedProducts, setSelectedProducts] = useState<number[]>([])
  const [uploadResult, setUploadResult] = useState<any>(null)
  const [loadingProducts, setLoadingProducts] = useState(false)

  // Ürünleri Supabase'ten getir (stoklu ve Trendyol'a yüklenmemiş)
  const [products, setProducts] = useState<{
    id: number
    baslik: string
    kategori: string[]
    fiyat: number
    stok: number
  }[]>([])

  useEffect(() => {
    const fetchProducts = async () => {
      setLoadingProducts(true)
      try {
        const res = await fetch(`/api/urunler?limit=50&stok=stoklu&trendyol=bekleme`, { cache: 'no-store' })
        const json = await res.json()
        const rows = Array.isArray(json?.data) ? json.data : []
        const mapped = rows.map((r: any) => ({
          id: r.id,
          baslik: r.baslik || `Ürün ${r.id}`,
          kategori: Array.isArray(r.kategori) ? r.kategori : [],
          fiyat: Number(r.satis_fiyati ?? r.liste_fiyati ?? r.lcw_fiyat ?? 0),
          stok: Number(toplamStokHesapla(r.bedenler_stok as any)),
        }))
        setProducts(mapped)
      } catch (e) {
        toast.error('Ürünler yüklenemedi')
      } finally {
        setLoadingProducts(false)
      }
    }
    fetchProducts()
  }, [])

  const handleUpload = async () => {
    if (selectedProducts.length === 0) {
      toast.error("Lütfen en az bir ürün seçin")
      return
    }

    if (!selectedStoreId) {
      toast.error("Lütfen bir mağaza seçin")
      return
    }

    setLoading(true)
    const toastId = toast.loading("Ürünler Trendyol'a yükleniyor...")

    try {
      // Smart upload API - otomatik marka, kategori, fiyat
      const result = await api.post('/smart-upload', {
        urunIds: selectedProducts,
        dryRun: false
      })

      if (result.success) {
        const summary = result.data?.summary || {}
        setUploadResult(result.data)
        setStep(3)

        toast.success(
          `✅ ${summary.uploaded || 0} ürün başarıyla yüklendi!`,
          { id: toastId }
        )

        console.log('Smart Upload Response:', result.data)
      } else {
        toast.error(result.error || 'Yükleme başarısız', { id: toastId })
        console.error('Upload Error:', result.details)
        setUploadResult(result)
        setStep(3)
      }
    } catch (error) {
      toast.error('Bir hata oluştu', { id: toastId })
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  const renderStep1 = () => (
    <Card>
      <CardHeader>
        <CardTitle>Adım 1: Ürün Seçimi</CardTitle>
        <CardDescription>
          Trendyol'a yüklemek istediğiniz ürünleri seçin
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Alert className="mb-4">
          <AlertDescription>
            Sadece detayı ve stoku olan ürünler görüntülenmektedir
          </AlertDescription>
        </Alert>

        {loadingProducts && (
          <div className="text-sm text-muted-foreground mb-4">Ürünler yükleniyor...</div>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px]">
                <Checkbox
                  checked={selectedProducts.length === products.length}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      setSelectedProducts(products.map(p => p.id))
                    } else {
                      setSelectedProducts([])
                    }
                  }}
                />
              </TableHead>
              <TableHead>Ürün</TableHead>
              <TableHead>Kategori</TableHead>
              <TableHead>Fiyat</TableHead>
              <TableHead>Stok</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((product) => (
              <TableRow key={product.id}>
                <TableCell>
                  <Checkbox
                    checked={selectedProducts.includes(product.id)}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setSelectedProducts([...selectedProducts, product.id])
                      } else {
                        setSelectedProducts(selectedProducts.filter(id => id !== product.id))
                      }
                    }}
                  />
                </TableCell>
                <TableCell>{product.baslik}</TableCell>
                <TableCell>{product.kategori[0] ?? '-'}</TableCell>
                <TableCell>{product.fiyat} TL</TableCell>
                <TableCell>
                  <Badge>{product.stok} adet</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {selectedProducts.length > 0 && (
          <div className="mt-4 p-4 bg-muted rounded-lg">
            <p className="text-sm font-medium">
              {selectedProducts.length} ürün seçildi
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )

  const renderStep2 = () => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          Adım 2: Akıllı Yükleme
        </CardTitle>
        <CardDescription>
          Sistem otomatik olarak marka, kategori ve fiyatları ayarlayacak
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <Alert className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
          <Sparkles className="h-4 w-4 text-blue-600" />
          <AlertDescription className="text-blue-900">
            <strong>🤖 Akıllı Yükleme Sistemi</strong>
            <ul className="mt-2 space-y-1 text-sm">
              <li>✓ Marka otomatik bulunur (LC Waikiki veya generic)</li>
              <li>✓ Kategoriler otomatik eşleştirilir</li>
              <li>✓ Barcodelar otomatik oluşturulur</li>
              <li>✓ Fiyatlar otomatik hesaplanır (fiyat aralıklarına göre)</li>
              <li>✓ Başarılı yüklemeler otomatik envantere eklenir</li>
            </ul>
          </AlertDescription>
        </Alert>

        <div className="grid gap-4">
          <div className="flex justify-between items-center p-4 bg-muted rounded-lg">
            <span className="font-medium">Seçilen Ürün Sayısı</span>
            <Badge variant="default" className="text-lg px-4 py-1">
              {selectedProducts.length}
            </Badge>
          </div>

          <div className="flex justify-between items-center p-4 bg-muted rounded-lg">
            <span className="font-medium">Mağaza</span>
            <Badge variant="secondary">{selectedStoreId ? 'Seçili ✓' : 'Seçilmedi'}</Badge>
          </div>
        </div>

        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <strong>⏱️ Not:</strong> Yükleme işlemi birkaç dakika sürebilir. Lütfen sayfayı kapatmayın.
          </AlertDescription>
        </Alert>

        <Button
          onClick={handleUpload}
          disabled={loading || !selectedStoreId}
          className="w-full"
          size="lg"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Yükleniyor...
            </>
          ) : (
            <>
              <Upload className="mr-2 h-4 w-4" />
              Akıllı Yüklemeyi Başlat
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  )

  const renderStep3 = () => {
    const summary = uploadResult?.summary || {}
    const uploadDetails = uploadResult?.uploadDetails || {}
    const details = uploadResult?.details || []

    const isSuccess = uploadResult?.success
    const hasFailures = summary.failed > 0

    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {isSuccess ? (
              <>
                <CheckCircle2 className="h-6 w-6 text-green-600" />
                Yükleme Tamamlandı
              </>
            ) : (
              <>
                <XCircle className="h-6 w-6 text-red-600" />
                Yükleme Başarısız
              </>
            )}
          </CardTitle>
          <CardDescription>
            {uploadResult?.error || 'Akıllı yükleme işlemi tamamlandı'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Özet İstatistikler */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-xs text-blue-600 font-medium">Toplam Ürün</p>
              <p className="text-2xl font-bold text-blue-900">{summary.total || 0}</p>
            </div>

            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-xs text-green-600 font-medium">Yüklenen</p>
              <p className="text-2xl font-bold text-green-900">{summary.uploaded || 0}</p>
            </div>

            <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
              <p className="text-xs text-purple-600 font-medium">Varyant</p>
              <p className="text-2xl font-bold text-purple-900">{summary.totalVariants || 0}</p>
            </div>

            {hasFailures && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-xs text-red-600 font-medium">Başarısız</p>
                <p className="text-2xl font-bold text-red-900">{summary.failed || 0}</p>
              </div>
            )}
          </div>

          {/* Batch Bilgisi */}
          {uploadDetails.batchId && (
            <div className="p-4 bg-muted rounded-lg">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Batch ID</span>
                <code className="text-xs bg-background px-3 py-1 rounded font-mono">
                  {uploadDetails.batchId}
                </code>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {uploadDetails.batchCount || 1} batch olarak gönderildi
              </p>
            </div>
          )}

          {/* Hata Detayları */}
          {!isSuccess && uploadResult?.error && (
            <Alert variant="destructive">
              <XCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Hata:</strong> {uploadResult.error}
                {uploadResult.details && (
                  <pre className="mt-2 text-xs overflow-auto max-h-40 bg-destructive/10 p-2 rounded">
                    {JSON.stringify(uploadResult.details, null, 2)}
                  </pre>
                )}
              </AlertDescription>
            </Alert>
          )}

          {/* Başarısız Ürünler */}
          {hasFailures && details.length > 0 && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-sm font-medium text-amber-900 mb-2">
                Başarısız Ürünler ({summary.failed})
              </p>
              <div className="space-y-2 max-h-60 overflow-auto">
                {details
                  .filter((d: any) => !d.success)
                  .map((item: any, idx: number) => (
                    <div key={idx} className="text-xs bg-white p-2 rounded border border-amber-200">
                      <p className="font-medium">Ürün ID: {item.urunId}</p>
                      {item.lcwKod && <p className="text-muted-foreground">LC Kod: {item.lcwKod}</p>}
                      <p className="text-red-600 mt-1">{item.error}</p>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Bilgilendirme */}
          <Alert className="bg-blue-50 border-blue-200">
            <Sparkles className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-900">
              <strong>ℹ️ Sonraki Adımlar:</strong>
              <ul className="mt-2 space-y-1 text-sm">
                <li>✓ Başarılı ürünler otomatik envantere eklendi</li>
                <li>✓ Trendyol'un onay süreci 5-15 dakika sürebilir</li>
                <li>✓ Ürünlerin durumunu "Envanter" sayfasından takip edebilirsiniz</li>
              </ul>
            </AlertDescription>
          </Alert>

          {/* Aksiyon Butonları */}
          <div className="flex gap-4">
            <Button
              variant="outline"
              onClick={() => {
                setStep(1)
                setSelectedProducts([])
                setUploadResult(null)
              }}
              className="flex-1"
            >
              Yeni Yükleme
            </Button>
            <Button asChild className="flex-1">
              <a href="/trendyol/envanter">
                Envanteri Görüntüle
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Toplu Ürün Yükleme</h1>
        <p className="text-muted-foreground">
          Ürünlerinizi Trendyol'a toplu olarak yükleyin
        </p>
      </div>

      {/* Progress */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-2">
            {[1, 2, 3].map((s) => (
              <div key={s} className="flex items-center">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-medium text-lg ${
                    step >= s
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {step > s ? <CheckCircle2 className="h-6 w-6" /> : s}
                </div>
                {s < 3 && (
                  <div
                    className={`h-1 w-32 mx-3 ${
                      step > s ? 'bg-primary' : 'bg-muted'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-between text-sm text-muted-foreground px-2">
            <span className="font-medium">Ürün Seçimi</span>
            <span className="font-medium">Akıllı Yükleme</span>
            <span className="font-medium">Sonuçlar</span>
          </div>
        </CardContent>
      </Card>

      {/* Steps */}
      {step === 1 && renderStep1()}
      {step === 2 && renderStep2()}
      {step === 3 && renderStep3()}

      {/* Navigation */}
      {step < 3 && (
        <div className="flex justify-between">
          <Button
            variant="outline"
            onClick={() => setStep(Math.max(1, step - 1))}
            disabled={step === 1}
          >
            <ChevronLeft className="mr-2 h-4 w-4" />
            Geri
          </Button>
          <Button
            onClick={() => setStep(Math.min(2, step + 1))}
            disabled={step === 1 && selectedProducts.length === 0}
          >
            İleri
            <ChevronRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  )
}
