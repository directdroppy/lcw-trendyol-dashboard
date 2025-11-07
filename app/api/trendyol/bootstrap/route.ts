import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const DEFAULT_BRANDS = [
  'LC WAIKIKI',
  'SOUTHBLUE',
  'XSIDE',
  'LCW Kids',
  'LCW ECO',
  'LCW Jeans',
  'LCW DREAM',
  'LCW Grace',
  'LCW ACCESSORIES',
  'KOOR',
]

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const origin = request.nextUrl.origin
    const body = await request.json().catch(() => ({} as any))
    const brands: string[] = Array.isArray(body?.brands) && body.brands.length ? body.brands : DEFAULT_BRANDS

    const results: any[] = []
    for (const name of brands) {
      const url = new URL(`${origin}/api/trendyol/lookup`)
      url.searchParams.set('type', 'brand')
      url.searchParams.set('name', name)

      const res = await fetch(url.toString(), { cache: 'no-store' })
      const payload = await res.json().catch(() => ({} as any))
      const list = payload?.data?.data?.brands ?? payload?.data?.brands ?? payload?.data ?? []

      let chosen: any = null
      if (Array.isArray(list)) {
        chosen = list.find((b: any) => (b?.name || '').toLowerCase() === name.toLowerCase()) || list[0]
      } else if (Array.isArray(list?.brands)) {
        chosen = list.brands[0]
      }

      if (!chosen?.id) {
        results.push({ name, status: 'not_found', sample: Array.isArray(list) ? list.slice(0, 3) : list })
        continue
      }

      const { error } = await supabase
        .from('marka_eslestirme')
        .upsert({ marka_adi: name, trendyol_brand_id: Number(chosen.id) }, { onConflict: 'marka_adi' })

      if (error) {
        results.push({ name, status: 'error', error: error.message })
      } else {
        results.push({ name, status: 'mapped', brandId: Number(chosen.id) })
      }
    }

    return NextResponse.json({ success: true, results })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'bootstrap failed' }, { status: 500 })
  }
}
