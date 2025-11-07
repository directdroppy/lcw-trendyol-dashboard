import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const origin = request.nextUrl.origin
    const body = await request.json().catch(() => ({} as any))
    const onlyRequired: boolean = body?.onlyRequired ?? true
    const categoryIds: number[] = Array.isArray(body?.categoryIds) ? body.categoryIds : []

    // 1) Kategori listesi: gövde verilmediyse, mevcut eslestirmeden çek
    let categories: { id: number; lcw_kategori?: string | null }[] = []
    if (categoryIds.length > 0) {
      categories = categoryIds.map((id) => ({ id }))
    } else {
      const { data: cats, error } = await supabase
        .from('kategori_eslestirme')
        .select('trendyol_kategori_id:id, lcw_kategori')
        .not('trendyol_kategori_id', 'is', null)
        .limit(100)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      categories = (cats || []).map((c: any) => ({ id: Number(c.trendyol_kategori_id), lcw_kategori: c.lcw_kategori }))
    }

    const results: any[] = []

    for (const cat of categories) {
      const url = new URL(`${origin}/api/trendyol/lookup`)
      url.searchParams.set('type', 'attributes')
      url.searchParams.set('categoryId', String(cat.id))

      const res = await fetch(url.toString(), { cache: 'no-store' })
      const payload = await res.json().catch(() => ({} as any))
      const raw = payload?.data

      // farklı cevap şemalarına karşı toleranslı ol
      const attrs: any[] = Array.isArray(raw?.attributes) ? raw.attributes : Array.isArray(raw) ? raw : []

      if (!Array.isArray(attrs) || attrs.length === 0) {
        results.push({ categoryId: cat.id, status: 'no_attributes' })
        continue
      }

      const norm = (s: string) => (s || '').toLowerCase()
      const isRequired = (a: any) => {
        if (!onlyRequired) return true
        return Boolean(a?.required || a?.isRequired)
      }

      const renkAttr = attrs.find((a) => isRequired(a) && (norm(a?.name).includes('renk') || norm(a?.name).includes('color')))
      const bedenAttr = attrs.find((a) => isRequired(a) && (norm(a?.name).includes('beden') || norm(a?.name).includes('size')))

      async function upsertAttr(localAttr: 'renk' | 'beden', attrId: number | undefined) {
        if (!attrId) return { localAttr, status: 'skipped' }
        const { data: exists } = await supabase
          .from('attribute_eslestirme')
          .select('id')
          .eq('trendyol_category_id', cat.id)
          .eq('local_attr', localAttr)
          .maybeSingle()
        if (exists?.id) {
          const { error: updErr } = await supabase
            .from('attribute_eslestirme')
            .update({ trendyol_attribute_id: Number(attrId) })
            .eq('id', exists.id)
          if (updErr) return { localAttr, status: 'error', error: updErr.message }
          return { localAttr, status: 'updated', attributeId: Number(attrId) }
        } else {
          const { error: insErr } = await supabase
            .from('attribute_eslestirme')
            .insert({ trendyol_category_id: cat.id, local_attr: localAttr, trendyol_attribute_id: Number(attrId), value_map: {} })
          if (insErr) return { localAttr, status: 'error', error: insErr.message }
          return { localAttr, status: 'inserted', attributeId: Number(attrId) }
        }
      }

      const r1 = await upsertAttr('renk', Number(renkAttr?.id || renkAttr?.attributeId))
      const r2 = await upsertAttr('beden', Number(bedenAttr?.id || bedenAttr?.attributeId))

      results.push({ categoryId: cat.id, renk: r1, beden: r2 })
    }

    return NextResponse.json({ success: true, count: results.length, results })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'bootstrap-attributes failed' }, { status: 500 })
  }
}
