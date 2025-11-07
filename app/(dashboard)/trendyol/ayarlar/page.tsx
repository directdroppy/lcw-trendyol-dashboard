"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Save, Key, TestTube, CheckCircle2, XCircle, Loader2, Sparkles, ExternalLink } from "lucide-react"
import { toast } from "sonner"
import { useStore } from "@/contexts/StoreContext"
import { useTrendyolAPI } from "@/lib/api-client"

export default function TrendyolAyarlarPage() {
  const { selectedStoreId } = useStore()
  const api = useTrendyolAPI()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testMode, setTestMode] = useState(false)
  const [supplierId, setSupplierId] = useState("")
  const [apiKey, setApiKey] = useState("")
  const [apiSecret, setApiSecret] = useState("")
  const [defaultKarMarji, setDefaultKarMarji] = useState(30)
  const [defaultKomisyon, setDefaultKomisyon] = useState(15)

  // Kategori otomatik eşleştirme
  const [matchingCategories, setMatchingCategories] = useState(false)
  const [categoryMatchResult, setCategoryMatchResult] = useState<any>(null)

  // Mağazanın credentials'larını yükle
  useEffect(() => {
    const loadCredentials = async () => {
      if (!selectedStoreId) {
        setLoading(false)
        return
      }

      try {
        const response = await fetch('/api/trendyol/credentials', {
          headers: {
            'X-Store-ID': selectedStoreId
          }
        })

        const data = await response.json()

        if (data.success && data.credentials) {
          setSupplierId(data.credentials.supplier_id || '')
          setApiKey(data.credentials.api_key || '')
          setApiSecret(data.credentials.api_secret || '')
        } else {
          // Henüz credentials kaydedilmemiş
          setSupplierId('')
          setApiKey('')
          setApiSecret('')
        }
      } catch (error) {
        console.error('Credentials yükleme hatası:', error)
        toast.error('API bilgileri yüklenemedi')
      } finally {
        setLoading(false)
      }
    }

    loadCredentials()
  }, [selectedStoreId])

  // Kategori komisyon oranları
  const [kategoriKomisyon] = useState([
    { kategori: "Kadın Giyim", komisyon: 15 },
    { kategori: "Erkek Giyim", komisyon: 15 },
    { kategori: "Çocuk Giyim", komisyon: 15 },
    { kategori: "Bebek", komisyon: 12 },
    { kategori: "Ev & Yaşam", komisyon: 18 },
    { kategori: "Ayakkabı", komisyon: 17 },
    { kategori: "Aksesuar", komisyon: 16 },
    { kategori: "Spor & Outdoor", komisyon: 15 },
  ])

  const handleSave = async () => {
    if (!selectedStoreId) {
      toast.error('Lütfen bir mağaza seçin')
      return
    }

    if (!supplierId || !apiKey || !apiSecret) {
      toast.error('Lütfen tüm API bilgilerini girin')
      return
    }

    setSaving(true)

    try {
      const response = await fetch('/api/trendyol/credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Store-ID': selectedStoreId
        },
        body: JSON.stringify({
          supplier_id: supplierId,
          api_key: apiKey,
          api_secret: apiSecret
        })
      })

      const data = await response.json()

      if (data.success) {
        toast.success(data.message || 'API bilgileri kaydedildi')
      } else {
        toast.error(data.error || 'Kaydetme işlemi başarısız')
      }
    } catch (error) {
      console.error('Kaydetme hatası:', error)
      toast.error('API bilgileri kaydedilemedi')
    } finally {
      setSaving(false)
    }
  }

  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{success: boolean, message: string} | null>(null)

  const handleTestConnection = async () => {
    if (!apiKey || !apiSecret || !supplierId) {
      toast.error("Lütfen tüm API bilgilerini girin")
      return
    }

    setTesting(true)
    setTestResult(null)
    toast.loading("Trendyol API'ye bağlanılıyor...")

    try {
      const response = await fetch('/api/trendyol/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, apiSecret, supplierId })
      })

      const data = await response.json()

      if (data.success) {
        setTestResult({ success: true, message: `Başarılı! ${data.brandCount} marka bulundu` })
        toast.success(`Bağlantı başarılı! ${data.brandCount} marka bulundu ✅`)
      } else {
        setTestResult({ success: false, message: data.error || 'Bağlantı başarısız' })
        toast.error(data.error || 'Bağlantı başarısız')
      }
    } catch (error) {
      setTestResult({ success: false, message: 'Sunucu hatası' })
      toast.error("Bağlantı test edilemedi")
    } finally {
      setTesting(false)
    }
  }

  const handleTestCategories = async () => {
    if (!apiKey || !apiSecret || !supplierId) {
      toast.error("Lütfen tüm API bilgilerini girin")
      return
    }

    toast.loading("Trendyol kategorileri çekiliyor...")

    try {
      const response = await fetch('/api/trendyol/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, apiSecret, supplierId })
      })

      const data = await response.json()

      if (data.success) {
        toast.success(`${data.totalCategories} kategori, ${data.leafCategories} leaf kategori bulundu ✅`)
        console.log('Trendyol Categories:', data.categories)
      } else {
        toast.error(data.error || 'Kategoriler alınamadı')
      }
    } catch (error) {
      toast.error("Kategoriler test edilemedi")
    }
  }

  const handleTestBrands = async () => {
    if (!apiKey || !apiSecret) {
      toast.error("Lütfen API Key ve Secret girin")
      return
    }

    toast.loading("Trendyol markaları çekiliyor...")

    try {
      const response = await fetch('/api/trendyol/brands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, apiSecret })
      })

      const data = await response.json()

      if (data.success) {
        const lcwInfo = data.lcwBrand
          ? `LC Waikiki bulundu! ID: ${data.lcwBrand.id}`
          : 'LC Waikiki markası bulunamadı'
        toast.success(`${data.totalBrands} marka bulundu. ${lcwInfo} ✅`)
        console.log('Trendyol Brands:', data.sampleBrands)
        console.log('LC Waikiki:', data.lcwBrand)
      } else {
        toast.error(data.error || 'Markalar alınamadı')
      }
    } catch (error) {
      toast.error("Markalar test edilemedi")
    }
  }

  const handleSearchGenericBrand = async () => {
    if (!apiKey || !apiSecret) {
      toast.error("Lütfen API Key ve Secret girin")
      return
    }

    toast.loading("Generic/Markasız seçenekler aranıyor...")

    try {
      const response = await fetch('/api/trendyol/search-brand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, apiSecret, searchTerm: '' })
      })

      const data = await response.json()

      if (data.success) {
        const genericCount = data.genericBrands?.length || 0
        const recommendedCount = data.recommendedBrands?.length || 0

        toast.success(`${genericCount} generic marka, ${recommendedCount} önerilen marka bulundu ✅`)

        console.log('🎯 Generic/Markasız Markalar:', data.genericBrands)
        console.log('📌 Önerilen Markalar (Trendyol Collection vb):', data.recommendedBrands)

        if (data.genericBrands && data.genericBrands.length > 0) {
          console.log('\n💡 Kullanabileceğiniz Generic Marka:')
          console.log(`ID: ${data.genericBrands[0].id}, İsim: ${data.genericBrands[0].name}`)
        }
      } else {
        toast.error(data.error || 'Marka arama başarısız')
      }
    } catch (error) {
      toast.error("Marka arama hatası")
    }
  }

  const handleTestInventory = async () => {
    toast.loading("Trendyol envanteri çekiliyor...")

    try {
      const response = await fetch('/api/trendyol/products?page=0&size=10')
      const data = await response.json()

      if (data.success) {
        const { totalElements, currentElements, totalPages } = data.pagination
        toast.success(`${totalElements} ürün bulundu! İlk ${currentElements} ürün gösteriliyor (${totalPages} sayfa) ✅`)
        console.log('📦 Trendyol Envanter:', data)
        console.log('📦 İlk 10 Ürün:', data.products)
      } else {
        toast.error(data.error || 'Envanter alınamadı')
      }
    } catch (error) {
      toast.error("Envanter test edilemedi")
    }
  }

  const handleAutoMatchCategories = async () => {
    if (!selectedStoreId) {
      toast.error('Lütfen bir mağaza seçin')
      return
    }

    setMatchingCategories(true)
    setCategoryMatchResult(null)
    const toastId = toast.loading("Kategoriler otomatik eşleştiriliyor...")

    try {
      const result = await api.post('/auto-match-categories', {})

      if (result.success) {
        const summary = result.data?.summary || {}
        setCategoryMatchResult(result.data)

        toast.success(
          `✅ ${summary.matched} kategori otomatik eşleştirildi!`,
          { id: toastId }
        )

        console.log('🎯 Kategori Eşleştirme Sonuçları:', result.data)
      } else {
        toast.error(result.error || 'Eşleştirme başarısız', { id: toastId })
      }
    } catch (error) {
      toast.error('Bir hata oluştu', { id: toastId })
      console.error('Category matching error:', error)
    } finally {
      setMatchingCategories(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
          <p className="text-sm text-muted-foreground">API bilgileri yükleniyor...</p>
        </div>
      </div>
    )
  }

  if (!selectedStoreId) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <XCircle className="h-12 w-12 mx-auto text-muted-foreground" />
          <div>
            <h3 className="text-lg font-semibold">Mağaza Seçilmedi</h3>
            <p className="text-sm text-muted-foreground mt-2">
              Lütfen üst menüden bir mağaza seçin
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Trendyol Ayarları</h1>
        <p className="text-muted-foreground">
          Trendyol API bağlantınızı ve varsayılan değerlerinizi yönetin
        </p>
      </div>

      {/* API Bilgileri */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Key className="h-5 w-5" />
                API Bilgileri
              </CardTitle>
              <CardDescription>
                Trendyol Seller API kimlik bilgileriniz
              </CardDescription>
            </div>
            <Badge variant={testMode ? "secondary" : "default"}>
              {testMode ? "Test Modu" : "Production"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Test Modu</Label>
              <p className="text-sm text-muted-foreground">
                Gerçek ürün yüklemeden önce test yapın
              </p>
            </div>
            <Switch checked={testMode} onCheckedChange={setTestMode} />
          </div>

          <Separator />

          <div className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="supplierId">Supplier ID</Label>
              <Input
                id="supplierId"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                placeholder="Supplier ID"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="apiKey">API Key</Label>
              <Input
                id="apiKey"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="API Key"
                type="password"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="apiSecret">API Secret</Label>
              <Input
                id="apiSecret"
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                placeholder="API Secret"
                type="password"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex gap-2 flex-wrap">
              <Button variant="outline" onClick={handleTestConnection} disabled={testing}>
                <TestTube className="h-4 w-4 mr-2" />
                Bağlantıyı Test Et
              </Button>
              <Button variant="outline" onClick={handleTestCategories}>
                Kategorileri Test Et
              </Button>
              <Button variant="outline" onClick={handleTestBrands}>
                Markaları Test Et
              </Button>
              <Button variant="outline" onClick={handleSearchGenericBrand} className="bg-orange-50 border-orange-300 hover:bg-orange-100">
                <Key className="h-4 w-4 mr-2" />
                Generic Marka Bul
              </Button>
              <Button variant="outline" onClick={handleTestInventory} className="bg-blue-50 border-blue-300 hover:bg-blue-100">
                <TestTube className="h-4 w-4 mr-2" />
                Envanteri Test Et
              </Button>
            </div>

            {testResult && (
              <div className={`p-3 rounded-lg flex items-start gap-2 ${testResult.success ? 'bg-green-50 text-green-900' : 'bg-red-50 text-red-900'}`}>
                {testResult.success ? <CheckCircle2 className="h-5 w-5 mt-0.5" /> : <XCircle className="h-5 w-5 mt-0.5" />}
                <div>
                  <p className="text-sm font-medium">{testResult.success ? 'Başarılı' : 'Hata'}</p>
                  <p className="text-sm">{testResult.message}</p>
                </div>
              </div>
            )}

            <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
              <p className="text-sm text-orange-900">
                <strong>⚠️ Marka Uyarısı:</strong> LC Waikiki markası Trendyol'da bulunmuyor.
                "Generic Marka Bul" butonuyla alternatif marka seçeneklerini görebilirsiniz.
                Console'da önerilen markaların ID'lerini bulacaksınız.
              </p>
            </div>

            <p className="text-xs text-muted-foreground">
              💡 Test butonlarıyla API bağlantınızı doğrulayın. Kategoriler ve markalar console'da görüntülenecek.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Varsayılan Fiyatlandırma */}
      <Card>
        <CardHeader>
          <CardTitle>Varsayılan Fiyatlandırma</CardTitle>
          <CardDescription>
            Yeni ürünler için kullanılacak varsayılan değerler
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="defaultKarMarji">Varsayılan Kar Marjı (%)</Label>
              <Input
                id="defaultKarMarji"
                type="number"
                value={defaultKarMarji}
                onChange={(e) => setDefaultKarMarji(Number(e.target.value))}
                min={0}
                max={100}
              />
              <p className="text-xs text-muted-foreground">
                Ürün fiyatına eklenecek varsayılan kar yüzdesi
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="defaultKomisyon">Varsayılan Komisyon (%)</Label>
              <Input
                id="defaultKomisyon"
                type="number"
                value={defaultKomisyon}
                onChange={(e) => setDefaultKomisyon(Number(e.target.value))}
                min={0}
                max={100}
              />
              <p className="text-xs text-muted-foreground">
                Kategori komisyonu yoksa kullanılacak oran
              </p>
            </div>
          </div>

          <div className="p-4 bg-muted rounded-lg space-y-2">
            <p className="text-sm font-medium">Örnek Hesaplama</p>
            <p className="text-xs text-muted-foreground">
              LC Waikiki Fiyat: 300 TL → Liste Fiyatı (KDV dahil): 360 TL
            </p>
            <p className="text-xs text-muted-foreground">
              Komisyon (%{defaultKomisyon}): {(360 * defaultKomisyon / 100).toFixed(2)} TL
            </p>
            <p className="text-xs text-muted-foreground">
              Kar Marjı (%{defaultKarMarji}): {(360 * defaultKarMarji / 100).toFixed(2)} TL
            </p>
            <p className="text-sm font-medium text-green-600">
              Satış Fiyatı: {(360 + (360 * defaultKomisyon / 100) + (360 * defaultKarMarji / 100)).toFixed(2)} TL
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Kategori Otomatik Eşleştirme */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-purple-600" />
                Kategori Otomatik Eşleştirme
              </CardTitle>
              <CardDescription>
                LC Waikiki kategorilerini Trendyol kategorileri ile otomatik eşleştirin
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-lg space-y-3">
            <p className="text-sm text-purple-900">
              <strong>🤖 Akıllı Eşleştirme:</strong> Sistem, ürünlerinizdeki kategorileri analiz eder ve Trendyol kategorileriyle otomatik olarak eşleştirir.
            </p>
            <ul className="text-xs text-purple-800 space-y-1 ml-4">
              <li>✓ Tam eşleşme ve benzerlik algoritması</li>
              <li>✓ Güvenlik skoru ile kalite kontrolü</li>
              <li>✓ Düşük skorlu eşleşmeler manuel onay için işaretlenir</li>
            </ul>
          </div>

          {categoryMatchResult && (
            <div className="grid grid-cols-3 gap-4">
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-xs text-blue-600 font-medium">Toplam Kategori</p>
                <p className="text-2xl font-bold text-blue-900">
                  {categoryMatchResult.summary?.total || 0}
                </p>
              </div>

              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-xs text-green-600 font-medium">Otomatik Eşleşti</p>
                <p className="text-2xl font-bold text-green-900">
                  {categoryMatchResult.summary?.matched || 0}
                </p>
              </div>

              <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                <p className="text-xs text-amber-600 font-medium">Manuel Gerekli</p>
                <p className="text-2xl font-bold text-amber-900">
                  {categoryMatchResult.summary?.needsReview || 0}
                </p>
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <Button
              onClick={handleAutoMatchCategories}
              disabled={matchingCategories || !selectedStoreId}
              className="flex-1"
              variant="default"
            >
              {matchingCategories ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Eşleştiriliyor...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Kategorileri Otomatik Eşleştir
                </>
              )}
            </Button>

            {categoryMatchResult && (
              <Button
                variant="outline"
                onClick={() => window.location.href = '/trendyol/kategoriler'}
              >
                Yönet
                <ExternalLink className="h-4 w-4 ml-2" />
              </Button>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            💡 İlk defa kullanıyorsanız önce kategorileri eşleştirmeniz gerekiyor. Bu işlem birkaç saniye sürer.
          </p>
        </CardContent>
      </Card>

      {/* Kategori Komisyon Oranları */}
      <Card>
        <CardHeader>
          <CardTitle>Kategori Bazlı Komisyon Oranları</CardTitle>
          <CardDescription>
            Trendyol'un kategori bazında aldığı komisyon oranları
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kategori</TableHead>
                <TableHead className="text-right">Komisyon Oranı</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {kategoriKomisyon.map((item) => (
                <TableRow key={item.kategori}>
                  <TableCell className="font-medium">{item.kategori}</TableCell>
                  <TableCell className="text-right">
                    <Badge variant="secondary">%{item.komisyon}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-xs text-muted-foreground mt-4">
            Bu oranlar Trendyol tarafından belirlenir ve değişiklik gösterebilir.
          </p>
        </CardContent>
      </Card>

      {/* Kaydet Butonu */}
      <div className="flex justify-end">
        <Button onClick={handleSave} size="lg" disabled={saving || !selectedStoreId}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Kaydediliyor...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              Ayarları Kaydet
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
