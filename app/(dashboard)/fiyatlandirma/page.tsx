'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useApiClient } from '@/lib/api-client'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DollarSign, Plus, Edit, Trash2, Loader2 } from "lucide-react"
import { toast } from "sonner"

interface FiyatAraligi {
  id: number
  min_fiyat: number
  max_fiyat: number | null
  kar_marji: number
  komisyon_orani: number
  kdv_orani: number
  aktif: boolean
  aciklama: string | null
}

export default function FiyatlandirmaPage() {
  const api = useApiClient()
  const [araliklar, setAraliklar] = useState<FiyatAraligi[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<FiyatAraligi | null>(null)
  const [saving, setSaving] = useState(false)

  // Form state
  const [formData, setFormData] = useState({
    min_fiyat: '',
    max_fiyat: '',
    kar_marji: '25',
    komisyon_orani: '16',
    kdv_orani: '20',
    aciklama: '',
    aktif: true
  })

  useEffect(() => {
    fetchAraliklar()
  }, [])

  const fetchAraliklar = async () => {
    try {
      const res = await api.get('/api/fiyat-araliklari')
      const data = await res.json()
      if (data.success) {
        setAraliklar(data.data)
      }
    } catch (error) {
      toast.error('Fiyat aralıkları yüklenemedi')
    } finally {
      setLoading(false)
    }
  }

  const handleAdd = () => {
    setEditingItem(null)
    setFormData({
      min_fiyat: '',
      max_fiyat: '',
      kar_marji: '25',
      komisyon_orani: '16',
      kdv_orani: '20',
      aciklama: '',
      aktif: true
    })
    setDialogOpen(true)
  }

  const handleEdit = (item: FiyatAraligi) => {
    setEditingItem(item)
    setFormData({
      min_fiyat: item.min_fiyat.toString(),
      max_fiyat: item.max_fiyat?.toString() || '',
      kar_marji: (Number(item.kar_marji) * 100).toString(),
      komisyon_orani: (Number(item.komisyon_orani) * 100).toString(),
      kdv_orani: (Number(item.kdv_orani) * 100).toString(),
      aciklama: item.aciklama || '',
      aktif: item.aktif
    })
    setDialogOpen(true)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const payload = {
        ...formData,
        min_fiyat: Number(formData.min_fiyat),
        max_fiyat: formData.max_fiyat ? Number(formData.max_fiyat) : null,
        kar_marji: Number(formData.kar_marji),
        komisyon_orani: Number(formData.komisyon_orani),
        kdv_orani: Number(formData.kdv_orani)
      }

      if (editingItem) {
        // Güncelleme
        const res = await api.put('/api/fiyat-araliklari', { ...payload, id: editingItem.id })
        const result = await res.json()
        if (result.success) {
          toast.success('Fiyat aralığı güncellendi')
          fetchAraliklar()
          setDialogOpen(false)
        } else {
          toast.error(result.error || 'Güncelleme başarısız')
        }
      } else {
        // Yeni ekleme
        const res = await api.post('/api/fiyat-araliklari', payload)
        const result = await res.json()
        if (result.success) {
          toast.success('Fiyat aralığı eklendi')
          fetchAraliklar()
          setDialogOpen(false)
        } else {
          toast.error(result.error || 'Ekleme başarısız')
        }
      }
    } catch (error) {
      toast.error('Bir hata oluştu')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Bu fiyat aralığını silmek istediğinizden emin misiniz?')) return

    try {
      const res = await api.delete(`/api/fiyat-araliklari?id=${id}`)
      const result = await res.json()
      if (result.success) {
        toast.success('Fiyat aralığı silindi')
        fetchAraliklar()
      } else {
        toast.error(result.error || 'Silme başarısız')
      }
    } catch (error) {
      toast.error('Bir hata oluştu')
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-96"><Loader2 className="h-8 w-8 animate-spin" /></div>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Fiyatlandırma Ayarları</h1>
          <p className="text-muted-foreground">
            Fiyat aralıklarına göre kar marjı ve komisyon oranlarını yönetin
          </p>
        </div>
        <Button onClick={handleAdd}>
          <Plus className="h-4 w-4 mr-2" />
          Yeni Aralık Ekle
        </Button>
      </div>

      {/* Bilgilendirme */}
      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="pt-6">
          <p className="text-sm text-blue-900">
            <strong>💡 Nasıl Çalışır?</strong> Her fiyat aralığı için farklı kar marjı belirleyebilirsiniz.
            Trendyol'a yüklenecek ürünlerin satış fiyatı, LC Waikiki fiyatına göre otomatik olarak
            uygun kar marjı ile hesaplanır.
          </p>
        </CardContent>
      </Card>

      {/* Fiyat Aralıkları Tablosu */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Fiyat Aralıkları
          </CardTitle>
          <CardDescription>
            {araliklar.length} adet fiyat aralığı tanımlı
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fiyat Aralığı</TableHead>
                <TableHead>Kar Marjı</TableHead>
                <TableHead>Komisyon</TableHead>
                <TableHead>KDV</TableHead>
                <TableHead>Açıklama</TableHead>
                <TableHead>Durum</TableHead>
                <TableHead className="text-right">İşlemler</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {araliklar.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground">
                    Henüz fiyat aralığı tanımlanmamış
                  </TableCell>
                </TableRow>
              ) : (
                araliklar.map((aralik) => (
                  <TableRow key={aralik.id}>
                    <TableCell className="font-medium">
                      {aralik.min_fiyat.toLocaleString('tr-TR')} TL
                      {aralik.max_fiyat ? ` - ${aralik.max_fiyat.toLocaleString('tr-TR')} TL` : '+'}
                    </TableCell>
                    <TableCell>
                      <Badge variant="default" className="bg-green-600">
                        %{(Number(aralik.kar_marji) * 100).toFixed(0)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      %{(Number(aralik.komisyon_orani) * 100).toFixed(0)}
                    </TableCell>
                    <TableCell>
                      %{(Number(aralik.kdv_orani) * 100).toFixed(0)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-xs truncate">
                      {aralik.aciklama || '-'}
                    </TableCell>
                    <TableCell>
                      {aralik.aktif ? (
                        <Badge variant="default">Aktif</Badge>
                      ) : (
                        <Badge variant="secondary">Pasif</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => handleEdit(aralik)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(aralik.id)}>
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Fiyat Aralığını Düzenle' : 'Yeni Fiyat Aralığı'}</DialogTitle>
            <DialogDescription>
              Fiyat aralığı ve kar marjı bilgilerini girin
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="min_fiyat">Min Fiyat (TL)</Label>
                <Input
                  id="min_fiyat"
                  type="number"
                  value={formData.min_fiyat}
                  onChange={(e) => setFormData({ ...formData, min_fiyat: e.target.value })}
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="max_fiyat">Max Fiyat (TL)</Label>
                <Input
                  id="max_fiyat"
                  type="number"
                  value={formData.max_fiyat}
                  onChange={(e) => setFormData({ ...formData, max_fiyat: e.target.value })}
                  placeholder="Sınırsız"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="kar_marji">Kar Marjı (%)</Label>
                <Input
                  id="kar_marji"
                  type="number"
                  value={formData.kar_marji}
                  onChange={(e) => setFormData({ ...formData, kar_marji: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="komisyon">Komisyon (%)</Label>
                <Input
                  id="komisyon"
                  type="number"
                  value={formData.komisyon_orani}
                  onChange={(e) => setFormData({ ...formData, komisyon_orani: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="kdv">KDV (%)</Label>
                <Input
                  id="kdv"
                  type="number"
                  value={formData.kdv_orani}
                  onChange={(e) => setFormData({ ...formData, kdv_orani: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="aciklama">Açıklama</Label>
              <Textarea
                id="aciklama"
                value={formData.aciklama}
                onChange={(e) => setFormData({ ...formData, aciklama: e.target.value })}
                placeholder="Bu aralık hakkında not..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              İptal
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingItem ? 'Güncelle' : 'Ekle'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
