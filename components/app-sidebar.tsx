"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Home,
  Package,
  Layers,
  Upload,
  ShoppingCart,
  Settings,
  FileText,
  DollarSign,
} from "lucide-react"

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar"

const menuItems = [
  {
    title: "Ana Sayfa",
    url: "/",
    icon: Home,
  },
  {
    title: "Ürünler",
    url: "/urunler",
    icon: Package,
  },
  {
    title: "Kategoriler",
    url: "/kategoriler",
    icon: Layers,
  },
  {
    title: "Fiyatlandırma",
    url: "/fiyatlandirma",
    icon: DollarSign,
  },
]

const trendyolMenuItems = [
  {
    title: "Trendyol Envanteri",
    url: "/trendyol/envanter",
    icon: Package,
  },
  {
    title: "Toplu Yükleme",
    url: "/trendyol/yukle",
    icon: Upload,
  },
  {
    title: "Siparişler",
    url: "/trendyol/siparisler",
    icon: ShoppingCart,
  },
  {
    title: "Trendyol Ayarları",
    url: "/trendyol/ayarlar",
    icon: FileText,
  },
]

export function AppSidebar() {
  const pathname = usePathname()

  return (
    <Sidebar>
      <SidebarHeader className="border-b px-6 py-4">
        <div className="flex items-center gap-2">
          <Package className="h-6 w-6" />
          <div>
            <h2 className="text-lg font-semibold">LCW → Trendyol</h2>
            <p className="text-xs text-muted-foreground">Dropshipping Dashboard</p>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menü</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={pathname === item.url}>
                    <Link href={item.url}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Trendyol</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {trendyolMenuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={pathname === item.url}>
                    <Link href={item.url}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t p-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === "/ayarlar"}>
              <Link href="/ayarlar">
                <Settings className="h-4 w-4" />
                <span>Ayarlar</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
