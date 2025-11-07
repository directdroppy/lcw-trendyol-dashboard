'use client'

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { type User } from '@supabase/supabase-js'
import { getUserStores, type Store, type UserStore } from '@/lib/supabase-auth'
import { createClient } from '@/lib/supabase/client'

interface StoreContextType {
  user: User | null
  stores: UserStore[]
  selectedStore: Store | null
  selectedStoreId: string | null
  isLoading: boolean
  selectStore: (storeId: string) => void
  refreshStores: () => Promise<void>
}

const StoreContext = createContext<StoreContextType | undefined>(undefined)

export function StoreProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const supabase = createClient()

  const [user, setUser] = useState<User | null>(null)
  const [stores, setStores] = useState<UserStore[]>([])
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const refreshStores = async (userId?: string) => {
    const targetUserId = userId || user?.id
    if (!targetUserId) return

    const userStores = await getUserStores(targetUserId)
    setStores(userStores)

    // İlk mağazayı otomatik seç (eğer seçili değilse)
    if (!selectedStoreId && userStores.length > 0) {
      const storedStoreId = localStorage.getItem('selectedStoreId')
      const storeExists = userStores.find(us => us.store_id === storedStoreId)
      setSelectedStoreId(storeExists ? storedStoreId : userStores[0].store_id)
    }
  }

  useEffect(() => {
    const initAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      setUser(user)

      if (user) {
        // User ID'yi direkt parametre olarak gönder
        await refreshStores(user.id)
      }
      // User yoksa redirect yapmıyoruz - server-side layout zaten kontrol ediyor

      setIsLoading(false)
    }

    initAuth()

    // Auth state değişikliklerini dinle
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setUser(session?.user ?? null)

        if (session?.user) {
          // User ID'yi direkt parametre olarak gönder
          await refreshStores(session.user.id)
        } else {
          setStores([])
          setSelectedStoreId(null)
          // Logout olduğunda login'e yönlendir
          if (event === 'SIGNED_OUT') {
            window.location.href = '/login'
          }
        }
      }
    )

    return () => {
      subscription.unsubscribe()
    }
  }, [supabase, router])

  const selectStore = (storeId: string) => {
    setSelectedStoreId(storeId)
    localStorage.setItem('selectedStoreId', storeId)
  }

  const selectedStore = stores.find(us => us.store_id === selectedStoreId)?.store || null

  return (
    <StoreContext.Provider
      value={{
        user,
        stores,
        selectedStore,
        selectedStoreId,
        isLoading,
        selectStore,
        refreshStores
      }}
    >
      {children}
    </StoreContext.Provider>
  )
}

export function useStore() {
  const context = useContext(StoreContext)
  if (context === undefined) {
    throw new Error('useStore must be used within a StoreProvider')
  }
  return context
}
