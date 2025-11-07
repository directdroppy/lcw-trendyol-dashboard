'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Activity, RefreshCw, Terminal } from 'lucide-react'

interface LogEntry {
  time: string
  message: string
}

interface LogsResponse {
  success: boolean
  service: string
  logs: LogEntry[]
  timestamp: string
}

export function LiveLogs() {
  const [scraperLogs, setScraperLogs] = useState<LogEntry[]>([])
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)

  const fetchLogs = async () => {
    setIsRefreshing(true)
    try {
      const response = await fetch('/api/logs?service=lcw-scraper&lines=50')
      const data: LogsResponse = await response.json()

      if (data.success) {
        setScraperLogs(data.logs)
      }

      setLastUpdate(new Date())
    } catch (error) {
      console.error('Failed to fetch logs:', error)
    } finally {
      setIsRefreshing(false)
    }
  }

  useEffect(() => {
    // İlk yükleme
    fetchLogs()

    // Otomatik yenileme
    if (autoRefresh) {
      const interval = setInterval(fetchLogs, 5000) // 5 saniyede bir
      return () => clearInterval(interval)
    }
  }, [autoRefresh])

  const formatTime = (isoString: string) => {
    const date = new Date(isoString)
    return date.toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Terminal className="h-5 w-5" />
              Canlı Scraper Logları
            </CardTitle>
            <CardDescription>
              Uzak sunucudaki scraper'ın gerçek zamanlı logları (PM2)
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {lastUpdate && (
              <span className="text-xs text-muted-foreground">
                Son güncelleme: {lastUpdate.toLocaleTimeString('tr-TR')}
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={fetchLogs}
              disabled={isRefreshing}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
              Yenile
            </Button>
            <Button
              variant={autoRefresh ? 'default' : 'outline'}
              size="sm"
              onClick={() => setAutoRefresh(!autoRefresh)}
            >
              <Activity className="h-4 w-4 mr-2" />
              {autoRefresh ? 'Otomatik Açık' : 'Otomatik Kapalı'}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Scraper Bilgileri */}
        <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
          <div className="flex items-center gap-3">
            <Badge variant="default" className="bg-green-600">Çalışıyor</Badge>
            <div>
              <p className="text-sm font-medium">fetch-product-details.js</p>
              <p className="text-xs text-muted-foreground">
                50 Batch Size | 50 Webshare Proxies | PM2: lcw-scraper
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Uzak Sunucu</p>
            <p className="text-xs font-mono">129.154.240.190</p>
          </div>
        </div>

        {/* Log Görüntüleyici */}
        <ScrollArea className="h-[400px] w-full rounded-md border p-4">
          {scraperLogs.length === 0 ? (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <p className="text-sm">Loglar yükleniyor...</p>
            </div>
          ) : (
            <div className="space-y-2">
              {scraperLogs.map((log, index) => (
                <div
                  key={index}
                  className="flex gap-3 text-sm font-mono p-2 hover:bg-muted rounded transition-colors"
                >
                  <span className="text-muted-foreground shrink-0">{formatTime(log.time)}</span>
                  <span className="break-all">{log.message}</span>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>

        <div className="p-3 bg-muted rounded-lg text-xs text-muted-foreground">
          <p>
            💡 <strong>İpucu:</strong> Loglar {autoRefresh ? '5 saniyede bir otomatik' : 'manuel'} yenilenir.
            Detaylı log görüntülemek için: <code className="text-xs bg-background px-1 py-0.5 rounded">ssh -i ssh-key.key ubuntu@129.154.240.190 "pm2 logs lcw-scraper"</code>
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
