import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') || 'brand' // brand | categories | attributes
    const name = searchParams.get('name') || ''
    const categoryId = searchParams.get('categoryId') || ''

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!supabaseUrl || !anonKey) {
      return NextResponse.json({ error: 'Supabase konfigürasyonu eksik' }, { status: 500 })
    }

    const fnUrl = new URL(`${supabaseUrl}/functions/v1/trendyol_lookup`)
    fnUrl.searchParams.set('type', type)
    if (name) fnUrl.searchParams.set('name', name)
    if (categoryId) fnUrl.searchParams.set('categoryId', categoryId)

    const res = await fetch(fnUrl.toString(), {
      headers: {
        Authorization: `Bearer ${anonKey}`,
      },
      cache: 'no-store',
    })

    const data = await res.json().catch(() => ({}))
    return NextResponse.json({ ok: res.ok, status: res.status, data })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'lookup hata' }, { status: 500 })
  }
}
