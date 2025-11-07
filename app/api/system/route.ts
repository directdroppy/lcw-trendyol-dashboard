import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  try {
    const supabase = await createClient()

    // Toplam ürün sayısı
    const { count: toplamUrun } = await supabase
      .from('urunler')
      .select('*', { count: 'exact', head: true })

    // Stoklu ürün sayısı
    const { count: stokluUrun } = await supabase
      .from('urunler')
      .select('*', { count: 'exact', head: true })
      .eq('stokta_var', true)

    // Detayı olan ürünler
    const { count: detayOlan } = await supabase
      .from('urunler')
      .select('*', { count: 'exact', head: true })
      .not('baslik', 'is', null)

    // En son eklenen ürünün tarihi
    const { data: sonUrun } = await supabase
      .from('urunler')
      .select('created_at')
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    return NextResponse.json({
      scraper: {
        status: "online",
        lastRun: sonUrun?.created_at || new Date().toISOString(),
        productsScraped: detayOlan || 0,
        totalUrls: toplamUrun || 0,
      },
      database: {
        status: "connected",
        totalProducts: toplamUrun || 0,
        withStock: stokluUrun || 0,
        withDetails: detayOlan || 0,
      },
      server: {
        location: "Oracle Cloud (Frankfurt)",
        ip: "129.154.240.190",
        status: "running",
      },
    })
  } catch (error) {
    console.error('System info error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch system info' },
      { status: 500 }
    )
  }
}
