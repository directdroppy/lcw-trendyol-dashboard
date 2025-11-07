import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const { productIds, limit = 10, dryRun = false } = body || {}

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!supabaseUrl || !anonKey) {
      return NextResponse.json({ error: 'Supabase konfigürasyonu eksik' }, { status: 500 })
    }

    const fnUrl = `${supabaseUrl}/functions/v1/trendyol_update_offers?dry-run=${dryRun ? 'true' : 'false'}`

    const payloadBody = Array.isArray(productIds) && productIds.length > 0
      ? { product_ids: productIds }
      : { limit }

    const res = await fetch(fnUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payloadBody),
      cache: 'no-store',
    })

    const payload = await res.json().catch(() => ({}))

    if (payload?.dryRun || dryRun) {
      return NextResponse.json({
        success: true,
        dryRun: true,
        totalItems: payload?.totalItems ?? 0,
        items: payload?.items ?? undefined,
        issues: payload?.issues ?? undefined,
        upstream: { ok: payload?.ok ?? res.ok, status: payload?.status ?? res.status },
      })
    }

    return NextResponse.json({
      success: res.ok && (payload?.ok ?? true),
      updatedCount: payload?.updatedCount ?? payload?.totalItems ?? (Array.isArray(payload?.items) ? payload.items.length : undefined) ?? null,
      upstream: { ok: payload?.ok ?? res.ok, status: payload?.status ?? res.status },
      response: payload?.response ?? payload,
    })
  } catch (error) {
    console.error('Trendyol offers update error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Güncelleme başarısız' },
      { status: 500 }
    )
  }
}
