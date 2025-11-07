import { TrendyolInventoryTable } from '@/components/trendyol/inventory-table'

export default function TrendyolEnvanterPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Trendyol Envanteri</h1>
          <p className="text-muted-foreground">
            Trendyol API'den gerçek zamanlı envanter görüntüleme
          </p>
        </div>
      </div>

      <TrendyolInventoryTable />
    </div>
  )
}
