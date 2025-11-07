import { NextResponse } from 'next/server'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const service = searchParams.get('service') || 'lcw-scraper'
  const lines = parseInt(searchParams.get('lines') || '50')

  try {
    // SSH key yolunu belirle (proje root'unda olmalı)
    const sshKeyPath = process.platform === 'win32'
      ? 'ssh-key.key'  // Windows için relative path
      : './ssh-key.key' // Unix için relative path

    const sshCommand = `ssh -i "${sshKeyPath}" -o StrictHostKeyChecking=no -o ConnectTimeout=5 ubuntu@129.154.240.190 "pm2 logs ${service} --lines ${lines} --nostream --raw 2>&1"`

    const { stdout, stderr } = await execAsync(sshCommand, {
      timeout: 10000, // 10 saniye timeout
      cwd: process.cwd() // Proje root dizininden çalıştır
    })

    // PM2 log çıktısını parse et
    const logLines = stdout.split('\n').filter(line => line.trim())
    const logs = []

    for (const line of logLines) {
      // PM2 log formatı: "2024-01-15T10:30:45: message"
      // veya sadece "message" olabilir
      const timestampMatch = line.match(/^(\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z?):?\s*(.*)/)

      if (timestampMatch) {
        logs.push({
          time: timestampMatch[1],
          message: timestampMatch[2].trim()
        })
      } else if (line.includes('|') || line.includes('PM2')) {
        // PM2 meta bilgileri - atla
        continue
      } else if (line.trim()) {
        // Timestamp olmayan loglar - şimdiki zamanı kullan
        logs.push({
          time: new Date().toISOString(),
          message: line.trim()
        })
      }
    }

    // En son loglar en üstte olsun
    const recentLogs = logs.reverse().slice(0, lines)

    return NextResponse.json({
      success: true,
      service,
      logs: recentLogs,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('PM2 logs fetch error:', error)

    // Hata durumunda basit bir mesaj döndür
    return NextResponse.json({
      success: false,
      service,
      logs: [{
        time: new Date().toISOString(),
        message: `Loglar yüklenemedi: ${error instanceof Error ? error.message : 'Bilinmeyen hata'}`
      }],
      timestamp: new Date().toISOString()
    })
  }
}
