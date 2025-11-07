import { NextRequest, NextResponse } from 'next/server'
import { getStoreIdFromRequest, validateStoreId } from '@/lib/store-helpers'

export async function GET(request: NextRequest) {
  try {
    // Store ID validation - Envanter mağaza özel olmalı
    const storeId = getStoreIdFromRequest(request)
    const validation = validateStoreId(storeId)

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const approved = (searchParams.get('approved') ?? 'true')
    const onSale = (searchParams.get('onSale') ?? 'true')
    const page = searchParams.get('page') ?? '0'
    const size = searchParams.get('size') ?? '20'
    const barcode = searchParams.get('barcode') ?? ''
    const raw = (searchParams.get('raw') ?? 'false') === 'true'
    const timeoutMs = Number(searchParams.get('timeoutMs') ?? '10000')

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!supabaseUrl || !anonKey) {
      return NextResponse.json({ error: 'Supabase konfigürasyonu eksik' }, { status: 500 })
    }

    const fnUrl = new URL(`${supabaseUrl}/functions/v1/trendyol_list_products`)
    fnUrl.searchParams.set('approved', approved)
    fnUrl.searchParams.set('onSale', onSale)
    fnUrl.searchParams.set('page', page)
    fnUrl.searchParams.set('size', size)
    if (barcode) fnUrl.searchParams.set('barcode', barcode)
    fnUrl.searchParams.set('timeoutMs', String(timeoutMs))
    if (raw) fnUrl.searchParams.set('raw', 'true')

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await fetch(fnUrl.toString(), {
        headers: {
          Authorization: `Bearer ${anonKey}`,
          'x-store-id': storeId! // Mağaza özel envanter için
        },
        cache: 'no-store',
        signal: controller.signal,
      })
      const data = await res.json().catch(() => ({}))
      const payload: any = {
        ok: res.ok,
        status: res.status,
        total: data?.total ?? null,
        items: Array.isArray(data?.items) ? data.items : [],
      }
      if (raw && data?.raw) payload.raw = data.raw
      return NextResponse.json(payload, { status: res.status })
    } catch (e: any) {
      const isAbort = e?.name === 'AbortError'
      return NextResponse.json({ error: isAbort ? 'Timeout' : (e?.message ?? 'inventory hata') }, { status: isAbort ? 504 : 500 })
    } finally {
      clearTimeout(timer)
    }
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'inventory hata' }, { status: 500 })
  }
}
