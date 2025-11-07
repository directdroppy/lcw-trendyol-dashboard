"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { RefreshCw } from "lucide-react"
import { toast } from "sonner"

export function OffersRefreshButton() {
  const [loading, setLoading] = useState(false)

  const handleClick = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/trendyol/offers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 50, dryRun: false }),
      })
      const data = await res.json().catch(() => ({}))

      if (res.ok) {
        const updated = data?.updatedCount ?? data?.totalItems ?? '—'
        toast.success(`Stok/Fiyat güncellendi. (${updated})`)
      } else {
        toast.error(data?.error || 'Güncelleme başarısız')
      }
    } catch (e) {
      toast.error('İstek başarısız')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button onClick={handleClick} disabled={loading}>
      <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
      Durumları Güncelle
    </Button>
  )
}
