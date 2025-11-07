import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import { Toaster } from "@/components/ui/sonner"
import { StoreProvider } from "@/contexts/StoreContext"
import { StoreSelector } from "@/components/store-selector"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Server-side auth check
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  return (
    <StoreProvider>
      <SidebarProvider>
        <div className="flex min-h-screen w-full">
          <AppSidebar />
          <main className="flex-1">
            <div className="border-b bg-background">
              <div className="flex h-16 items-center justify-between px-6">
                <SidebarTrigger />
                <StoreSelector />
              </div>
            </div>
            <div className="p-6">{children}</div>
          </main>
        </div>
        <Toaster />
      </SidebarProvider>
    </StoreProvider>
  )
}
