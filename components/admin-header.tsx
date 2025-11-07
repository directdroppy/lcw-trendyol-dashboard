'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { LogOut, Home } from 'lucide-react'
import { signOut } from '@/lib/supabase-auth'
import { toast } from 'sonner'
import Link from 'next/link'

export function AdminHeader() {
  const router = useRouter()

  const handleSignOut = async () => {
    await signOut()
    toast.success('Çıkış yapıldı')
    router.push('/login')
  }

  return (
    <div className="border-b">
      <div className="flex h-16 items-center justify-between px-6">
        <h1 className="text-2xl font-bold">Admin Panel</h1>
        <div className="flex items-center gap-2">
          <Link href="/">
            <Button variant="outline" size="sm">
              <Home className="h-4 w-4 mr-2" />
              Dashboard
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={handleSignOut}>
            <LogOut className="h-4 w-4 mr-2" />
            Çıkış Yap
          </Button>
        </div>
      </div>
    </div>
  )
}
