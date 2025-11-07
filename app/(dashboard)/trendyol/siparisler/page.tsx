"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ShoppingCart, ExternalLink, Package, Truck, CheckCircle2, Clock, Search } from "lucide-react"
import { format } from "date-fns"
import { tr } from "date-fns/locale"

interface Order {
  orderNumber: string
  orderDate: string
  customerName: string
  productName: string
  size: string
  quantity: number
  totalPrice: number
  status: string
  lcwUrl: string
}

export default function SiparislerPage() {
  const [orders, setOrders] = useState<Order[]>([
    {
      orderNumber: "TY123456789",
      orderDate: new Date().toISOString(),
      customerName: "Müşteri A.",
      productName: "LCW Vision Kadın Sweatshirt",
      size: "M",
      quantity: 1,
      totalPrice: 599.99,
      status: "new",
      lcwUrl: "https://www.lcw.com/...",
    },
    {
      orderNumber: "TY123456790",
      orderDate: new Date(Date.now() - 86400000).toISOString(),
      customerName: "Müşteri B.",
      productName: "LCW ECO Erkek Pantolon",
      size: "L",
      quantity: 2,
      totalPrice: 799.98,
      status: "preparing",
      lcwUrl: "https://www.lcw.com/...",
    },
  ])

  const [filter, setFilter] = useState("all")
  const [search, setSearch] = useState("")

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; variant: any; icon: any }> = {
      new: {
        label: "Yeni Sipariş",
        variant: "default",
        icon: ShoppingCart,
      },
      preparing: {
        label: "Hazırlanıyor",
        variant: "secondary",
        icon: Package,
      },
      shipped: {
        label: "Kargoda",
        variant: "default",
        icon: Truck,
      },
      delivered: {
        label: "Teslim Edildi",
        variant: "default",
        icon: CheckCircle2,
      },
    }

    const config = statusConfig[status] || statusConfig.new
    const Icon = config.icon

    return (
      <Badge variant={config.variant as any} className="gap-1">
        <Icon className="h-3 w-3" />
        {config.label}
      </Badge>
    )
  }

  const stats = {
    total: orders.length,
    new: orders.filter((o) => o.status === "new").length,
    preparing: orders.filter((o) => o.status === "preparing").length,
    shipped: orders.filter((o) => o.status === "shipped").length,
  }

  const filteredOrders = orders.filter((order) => {
    if (filter !== "all" && order.status !== filter) return false
    if (search && !order.orderNumber.toLowerCase().includes(search.toLowerCase()) &&
        !order.productName.toLowerCase().includes(search.toLowerCase())) {
      return false
    }
    return true
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Sipariş Yönetimi</h1>
        <p className="text-muted-foreground">
          Trendyol siparişlerinizi takip edin ve yönetin
        </p>
      </div>

      {/* İstatistikler */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Toplam Sipariş</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground">Tüm zamanlar</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Yeni</CardTitle>
            <Clock className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{stats.new}</div>
            <p className="text-xs text-muted-foreground">Bekleyen siparişler</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Hazırlanıyor</CardTitle>
            <Package className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{stats.preparing}</div>
            <p className="text-xs text-muted-foreground">İşlem görüyor</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Kargoda</CardTitle>
            <Truck className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.shipped}</div>
            <p className="text-xs text-muted-foreground">Yolda</p>
          </CardContent>
        </Card>
      </div>

      {/* Filtreler */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Sipariş no veya ürün ara..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Durum filtrele" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tüm Siparişler</SelectItem>
                <SelectItem value="new">Yeni</SelectItem>
                <SelectItem value="preparing">Hazırlanıyor</SelectItem>
                <SelectItem value="shipped">Kargoda</SelectItem>
                <SelectItem value="delivered">Teslim Edildi</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Sipariş Listesi */}
      <Card>
        <CardHeader>
          <CardTitle>Siparişler</CardTitle>
          <CardDescription>
            {filteredOrders.length} sipariş görüntüleniyor
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sipariş No</TableHead>
                <TableHead>Tarih</TableHead>
                <TableHead>Ürün</TableHead>
                <TableHead>Beden</TableHead>
                <TableHead>Adet</TableHead>
                <TableHead className="text-right">Tutar</TableHead>
                <TableHead>Durum</TableHead>
                <TableHead className="text-right">İşlemler</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    Sipariş bulunamadı
                  </TableCell>
                </TableRow>
              ) : (
                filteredOrders.map((order) => (
                  <TableRow key={order.orderNumber}>
                    <TableCell className="font-medium">{order.orderNumber}</TableCell>
                    <TableCell>
                      {format(new Date(order.orderDate), "dd MMM yyyy HH:mm", {
                        locale: tr,
                      })}
                    </TableCell>
                    <TableCell>
                      <div className="max-w-[200px]">
                        <div className="font-medium line-clamp-1">{order.productName}</div>
                        <div className="text-xs text-muted-foreground">{order.customerName}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{order.size}</Badge>
                    </TableCell>
                    <TableCell>{order.quantity}</TableCell>
                    <TableCell className="text-right font-medium">
                      {order.totalPrice.toLocaleString("tr-TR", {
                        style: "currency",
                        currency: "TRY",
                      })}
                    </TableCell>
                    <TableCell>{getStatusBadge(order.status)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" asChild>
                        <a href={order.lcwUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4 mr-2" />
                          Satın Al
                        </a>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Dropshipping Uyarısı */}
      <Card className="border-blue-200 bg-blue-50">
        <CardHeader>
          <CardTitle className="text-blue-900">💡 Dropshipping İpucu</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-blue-800">
          <p>
            Yeni sipariş geldiğinde, "Satın Al" butonuna tıklayarak ürünü LC Waikiki'den
            hemen sipariş edebilirsiniz. Müşteri adresini Trendyol panelinden alıp,
            LC Waikiki'ye teslimat adresi olarak girebilirsiniz.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
