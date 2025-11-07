import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const origin = request.nextUrl.origin
    const body = await request.json().catch(() => ({} as any))
    const limit: number = Number(body?.limit ?? 30)

    // 1) Ürünlerden benzersiz "leaf" kategori isimlerini çıkar
    const { data: rows, error: err } = await supabase
      .from('urunler')
      .select('id, kategori')
      .neq('kategori', null)
      .limit(300)

    if (err) return NextResponse.json({ error: err.message }, { status: 500 })

    const leafSet = new Set<string>()
    for (const r of rows ?? []) {
      const cats: string[] = Array.isArray(r.kategori) ? r.kategori : []
      const leaf = cats[cats.length - 1]
      if (leaf) leafSet.add(leaf)
      if (leafSet.size >= limit) break
    }

    const leaves = Array.from(leafSet)
    const results: any[] = []

    for (const leaf of leaves) {
      const url = new URL(`${origin}/api/trendyol/lookup`)
      url.searchParams.set('type', 'categories')
      url.searchParams.set('name', leaf)

      const res = await fetch(url.toString(), { cache: 'no-store' })
      const payload = await res.json().catch(() => ({} as any))
      const list = Array.isArray(payload?.data) ? payload.data : []

      const chosen = list[0]
      if (!chosen?.id) {
        results.push({ leaf, status: 'not_found', sample: list.slice(0, 3) })
        continue
      }

      const { error: upsertErr } = await supabase
        .from('kategori_eslestirme')
        .upsert({
          lcw_kategori: leaf,
          trendyol_kategori_adi: chosen?.path || chosen?.name || String(chosen?.id),
          trendyol_kategori_id: Number(chosen.id),
        }, { onConflict: 'lcw_kategori' })

      if (upsertErr) {
        results.push({ leaf, status: 'error', error: upsertErr.message })
      } else {
        results.push({ leaf, status: 'mapped', categoryId: Number(chosen.id) })
      }
    }

    return NextResponse.json({ success: true, count: results.length, results })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'bootstrap-categories failed' }, { status: 500 })
  }
}
