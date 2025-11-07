import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  // ÜRÜNLER PAYLAŞIMLI - Tüm mağazalar aynı ürün havuzunu görür
  // Her mağaza bu ürünleri kendi Trendyol hesabına yükleyebilir
  // Mapping bilgileri trendyol_product_mapping tablosunda mağaza bazında tutulur

  const searchParams = request.nextUrl.searchParams

  const page = parseInt(searchParams.get('page') || '1')
  const limit = parseInt(searchParams.get('limit') || '50')
  const kategori = searchParams.get('kategori')
  const stokDurumu = searchParams.get('stok')
  const trendyolDurumu = searchParams.get('trendyol')
  const arama = searchParams.get('q')

  const start = (page - 1) * limit
  const end = start + limit - 1

  let query = supabase
    .from('urunler')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })

  // Filtreler
  if (kategori) {
    query = query.contains('kategori', [kategori])
  }

  if (stokDurumu === 'stoklu') {
    query = query.eq('stokta_var', true)
  } else if (stokDurumu === 'stoksuz') {
    query = query.eq('stokta_var', false)
  }

  if (trendyolDurumu === 'yuklendi') {
    query = query.not('trendyol_urun_id', 'is', null)
  } else if (trendyolDurumu === 'bekleme') {
    query = query.is('trendyol_urun_id', null)
  }

  if (arama) {
    query = query.or(`baslik.ilike.%${arama}%,lcw_urun_kodu.ilike.%${arama}%`)
  }

  const { data, error, count } = await query.range(start, end)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({
    data,
    pagination: {
      page,
      limit,
      total: count || 0,
      totalPages: Math.ceil((count || 0) / limit),
    },
  })
}
