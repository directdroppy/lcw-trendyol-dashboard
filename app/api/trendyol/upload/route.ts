import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * @deprecated Bu endpoint Supabase Edge Function kullanıyor.
 * Bunun yerine /api/trendyol/upload-products veya /api/trendyol/smart-upload kullanın.
 *
 * Bu endpoint sadece geriye dönük uyumluluk için tutulmuştur.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { productIds, karMarji = 30, komisyonOrani = 15, dryRun = false } = body

    if (!productIds || !Array.isArray(productIds) || productIds.length === 0) {
      return NextResponse.json({ error: 'Ürün ID listesi gerekli' }, { status: 400 })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!supabaseUrl || !anonKey) {
      return NextResponse.json({ error: 'Supabase konfigürasyonu eksik' }, { status: 500 })
    }

    // Supabase Edge Function çağrısı (trendyol_create_products)
    const fnUrl = `${supabaseUrl}/functions/v1/trendyol_create_products?dry-run=${dryRun ? 'true' : 'false'}`
    const res = await fetch(fnUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        product_ids: productIds,
        send: !dryRun,
        limit: productIds.length,
      }),
      cache: 'no-store',
    })

    const payload = await res.json().catch(() => ({}))

    // Dry-run ise: issues listesini yüzeye çıkar
    if (payload?.dryRun || dryRun) {
      const issues = Array.isArray(payload?.issues) ? payload.issues : []
      const errors = issues.map((i: any) => `${i.urun_id ?? ''}: ${i.type ?? 'issue'}`)
      return NextResponse.json({
        success: true,
        batchRequestId: null,
        uploadedCount: 0,
        productCount: productIds.length,
        errors: errors.length ? errors : undefined,
        debug: { totalItems: payload?.totalItems ?? 0, sample: payload?.sample ?? [] },
      })
    }

    // Gönderim başarılıysa DB'yi güncelle
    const batchRequestId = payload?.response?.batchRequestId ?? payload?.batchRequestId ?? null

    // Supabase client oluştur
    const supabase = await createClient()

    // DB güncelleme
    const updatePayload = {
      trendyol_batch_id: batchRequestId,
      trendyol_durum: 'yuklendi',
      trendyol_yuklenme_tarihi: new Date().toISOString(),
      hedef_kar_marji: karMarji,
      komisyon_orani: komisyonOrani,
      updated_at: new Date().toISOString(),
    }

    const updatePromises = productIds.map((id: number) =>
      supabase
        .from('urunler')
        .update(updatePayload)
        .eq('id', id)
    )
    await Promise.all(updatePromises)

    return NextResponse.json({
      success: true,
      batchRequestId,
      uploadedCount: productIds.length,
      productCount: productIds.length,
      errors: undefined,
      upstream: { ok: payload?.ok ?? res.ok, status: payload?.status ?? res.status },
    })
  } catch (error) {
    console.error('Trendyol upload error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Yükleme başarısız' },
      { status: 500 }
    )
  }
}
