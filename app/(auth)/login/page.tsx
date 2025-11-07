'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { login } from './actions'
import { toast } from 'sonner'
import { Loader2, Store } from 'lucide-react'

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (formData: FormData) => {
    setIsLoading(true)

    try {
      const result = await login(formData)

      if (result?.error) {
        toast.error('Giriş başarısız: ' + result.error)
        setIsLoading(false)
      } else {
        toast.success('Giriş başarılı! Yönlendiriliyorsunuz...')
        // redirect action'da yapılacak
      }
    } catch (error) {
      toast.error('Bir hata oluştu')
      console.error('Login error:', error)
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <div className="flex items-center justify-center mb-4">
            <div className="bg-primary text-primary-foreground p-3 rounded-full">
              <Store className="h-8 w-8" />
            </div>
          </div>
          <CardTitle className="text-2xl text-center">Mağaza Paneli Girişi</CardTitle>
          <CardDescription className="text-center">
            LC Waikiki - Trendyol Dashboard
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">E-posta</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="ornek@email.com"
                required
                disabled={isLoading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Şifre</Label>
              <Input
                id="password"
                name="password"
                type="password"
                placeholder="••••••••"
                required
                disabled={isLoading}
              />
            </div>

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Giriş yapılıyor...
                </>
              ) : (
                'Giriş Yap'
              )}
            </Button>

            <div className="text-center text-sm text-muted-foreground">
              Hesap erişimi için yöneticinize başvurun
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
