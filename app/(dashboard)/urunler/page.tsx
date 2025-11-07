import { Suspense } from "react"
import { ProductTableAdvanced } from "@/components/dashboard/product-table-advanced"
import { ProductFilters } from "@/components/dashboard/product-filters"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import { Urun } from "@/types/product"
import { Skeleton } from "@/components/ui/skeleton"
import { hesaplaFiyat } from "@/lib/price-calculator"

interface FiyatAraligi {
  min_fiyat: number
  max_fiyat: number | null
  kar_marji: number
  komisyon_orani: number
  kdv_orani: number
}

// Fiyata göre uygun aralığı bul
function fiyatAraligiBul(fiyat: number, araliklar: FiyatAraligi[]) {
  return araliklar.find(
    (a) => a.min_fiyat <= fiyat && (a.max_fiyat === null || a.max_fiyat > fiyat)
  )
}

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

async function getProducts(params: { [key: string]: string | string[] | undefined }) {
  const supabase = await createClient()

  const page = Number(params.page) || 1
  const limit = 50
  const start = (page - 1) * limit
  const end = start + limit - 1

  let query = supabase
    .from('urunler')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })

  // Filtreleme
  if (params.kategori) {
    query = query.contains('kategori', [params.kategori as string])
  }

  if (params.stok === 'stoklu') {
    query = query.eq('stokta_var', true)
  } else if (params.stok === 'stoksuz') {
    query = query.eq('stokta_var', false)
  }

  if (params.trendyol === 'yuklendi') {
    query = query.not('trendyol_urun_id', 'is', null)
  } else if (params.trendyol === 'beklemede') {
    query = query.is('trendyol_urun_id', null)
  } else if (params.trendyol === 'aktif') {
    query = query.eq('trendyol_durum', 'aktif')
  } else if (params.trendyol === 'hata') {
    query = query.eq('trendyol_durum', 'hata')
  }

  if (params.detay === 'var') {
    query = query.not('baslik', 'is', null)
  } else if (params.detay === 'yok') {
    query = query.is('baslik', null)
  }

  if (params.q) {
    query = query.or(`baslik.ilike.%${params.q}%,lcw_urun_kodu.ilike.%${params.q}%`)
  }

  const { data, error, count } = await query.range(start, end)

  if (error) {
    console.error('Error fetching products:', error)
    return { data: [], count: 0 }
  }

  return { data: data as Urun[], count: count || 0 }
}

async function getKategoriler() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('urunler')
    .select('kategori')
    .not('kategori', 'is', null)

  const kategoriSet = new Set<string>()
  data?.forEach((item) => {
    const anaKategori = item.kategori?.[0]
    if (anaKategori) kategoriSet.add(anaKategori)
  })

  return Array.from(kategoriSet).sort()
}

export default async function UrunlerPage({ searchParams }: PageProps) {
  const params = await searchParams
  const supabase = await createClient()

  // Fiyat aralıklarını ve ürünleri paralel çek
  const [{ data: products, count }, kategoriler, { data: fiyatAraliklari }] = await Promise.all([
    getProducts(params),
    getKategoriler(),
    supabase.from('fiyat_araliklari').select('*').eq('aktif', true).order('min_fiyat'),
  ])

  // Her ürün için dinamik fiyat hesapla
  const productsWithPricing = products.map((product) => {
    if (!product.lcw_fiyat) return product

    const aralik = fiyatAraligiBul(product.lcw_fiyat, (fiyatAraliklari || []) as FiyatAraligi[])

    if (aralik) {
      const hesaplananFiyat = hesaplaFiyat(
        product.lcw_fiyat,
        Number(aralik.kdv_orani) * 100,
        Number(aralik.komisyon_orani) * 100,
        Number(aralik.kar_marji) * 100
      )

      return {
        ...product,
        satis_fiyati: hesaplananFiyat.satis_fiyati,
        kar_marji_yuzdesi: Number(aralik.kar_marji) * 100, // UI'da göstermek için
      }
    }

    return product
  })

  const currentPage = Number(params.page) || 1
  const totalPages = Math.ceil(count / 50)

  // Aktif filtre sayısı
  const activeFilters = [params.q, params.kategori, params.stok, params.trendyol, params.detay].filter(Boolean).length

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Ürün Envanteri</h1>
          <p className="text-muted-foreground">
            Toplam {count.toLocaleString('tr-TR')} ürün
            {activeFilters > 0 && ` (${activeFilters} filtre aktif)`}
          </p>
        </div>
      </div>

      <ProductFilters kategoriler={kategoriler} />

      <Suspense fallback={<Skeleton className="h-[600px]" />}>
        <ProductTableAdvanced products={productsWithPricing} />
      </Suspense>

      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <Button
            variant="outline"
            disabled={currentPage <= 1}
            asChild={currentPage > 1}
          >
            {currentPage > 1 ? (
              <a href={`/urunler?${new URLSearchParams(params as any).toString().replace(/&?page=\d+/, '')}&page=${currentPage - 1}`}>
                Önceki
              </a>
            ) : (
              <span>Önceki</span>
            )}
          </Button>
          <div className="flex items-center px-4 text-sm text-muted-foreground">
            Sayfa {currentPage} / {totalPages}
          </div>
          <Button
            variant="outline"
            disabled={currentPage >= totalPages}
            asChild={currentPage < totalPages}
          >
            {currentPage < totalPages ? (
              <a href={`/urunler?${new URLSearchParams(params as any).toString().replace(/&?page=\d+/, '')}&page=${currentPage + 1}`}>
                Sonraki
              </a>
            ) : (
              <span>Sonraki</span>
            )}
          </Button>
        </div>
      )}
    </div>
  )
}
