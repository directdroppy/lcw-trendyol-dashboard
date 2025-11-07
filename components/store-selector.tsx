'use client'

import { useStore } from '@/contexts/StoreContext'
import { Store, ChevronDown, LogOut } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { signOut } from '@/lib/supabase-auth'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

export function StoreSelector() {
  const router = useRouter()
  const { user, stores, selectedStore, selectStore, isLoading } = useStore()

  const handleSignOut = async () => {
    await signOut()
    toast.success('Çıkış yapıldı')
    router.push('/login')
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        Yükleniyor...
      </div>
    )
  }

  if (!selectedStore) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        Mağaza bulunamadı
      </div>
    )
  }

  return (
    <div className="flex items-center gap-4">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="flex items-center gap-2">
            <Store className="h-4 w-4" />
            <span className="font-medium">{selectedStore.name}</span>
            <ChevronDown className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="flex flex-col">
            <span>Mağazalar</span>
            <span className="text-xs font-normal text-muted-foreground">
              {user?.email}
            </span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {stores.map((userStore) => (
            <DropdownMenuItem
              key={userStore.store_id}
              onClick={() => selectStore(userStore.store_id)}
              className="cursor-pointer"
            >
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center gap-2">
                  <Store className="h-4 w-4" />
                  <span>{userStore.store?.name}</span>
                </div>
                {userStore.store_id === selectedStore.id && (
                  <div className="h-2 w-2 rounded-full bg-green-600" />
                )}
              </div>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer text-destructive">
            <LogOut className="h-4 w-4 mr-2" />
            Çıkış Yap
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
