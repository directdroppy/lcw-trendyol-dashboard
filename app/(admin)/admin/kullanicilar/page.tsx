'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { toast } from 'sonner'
import { Plus, Loader2, Users, ShieldCheck } from 'lucide-react'
import Link from 'next/link'

interface Store {
  id: string
  name: string
  slug: string
}

interface UserWithStores {
  id: string
  email: string
  user_metadata: {
    full_name?: string
  }
  created_at: string
  stores: Array<{
    store_id: string
    store_name: string
    role: string
  }>
}

export default function KullanicilarPage() {
  const [stores, setStores] = useState<Store[]>([])
  const [users, setUsers] = useState<UserWithStores[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    full_name: '',
    selectedStores: [] as string[],
    role: 'admin' as 'admin' | 'manager' | 'viewer',
  })

  const fetchData = async () => {
    try {
      // Fetch stores
      const storesResponse = await fetch('/api/admin/stores')
      const storesData = await storesResponse.json()

      if (storesData.success) {
        setStores(storesData.stores.filter((s: Store) => s.is_active !== false))
      }

      // Fetch users
      const usersResponse = await fetch('/api/admin/users')
      const usersData = await usersResponse.json()

      if (usersData.success) {
        setUsers(usersData.users)
      }
    } catch (error) {
      toast.error('Veriler yüklenirken hata oluştu')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const handleStoreToggle = (storeId: string) => {
    setFormData(prev => ({
      ...prev,
      selectedStores: prev.selectedStores.includes(storeId)
        ? prev.selectedStores.filter(id => id !== storeId)
        : [...prev.selectedStores, storeId]
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (formData.selectedStores.length === 0) {
      toast.error('En az bir mağaza seçmelisiniz')
      return
    }

    setSubmitting(true)

    try {
      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      const data = await response.json()

      if (data.success) {
        toast.success('Kullanıcı başarıyla oluşturuldu')
        setFormData({
          email: '',
          password: '',
          full_name: '',
          selectedStores: [],
          role: 'admin',
        })
        fetchData()
      } else {
        toast.error(data.error || 'Kullanıcı oluşturulamadı')
      }
    } catch (error) {
      toast.error('Bir hata oluştu')
      console.error(error)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Kullanıcılar</h2>
          <p className="text-muted-foreground">
            Yeni kullanıcı oluşturun ve mağazalara atayın
          </p>
        </div>
        <Link href="/admin">
          <Button variant="outline">Geri Dön</Button>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Yeni Kullanıcı Formu */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Yeni Kullanıcı Oluştur
            </CardTitle>
            <CardDescription>
              Kullanıcı oluşturun ve mağazalara erişim verin
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">E-posta *</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="kullanici@ornek.com"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Şifre *</Label>
                <Input
                  id="password"
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="Minimum 6 karakter"
                  required
                  minLength={6}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="full_name">Ad Soyad *</Label>
                <Input
                  id="full_name"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  placeholder="Örn: Ahmet Yılmaz"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="role">Rol *</Label>
                <Select
                  value={formData.role}
                  onValueChange={(value: 'admin' | 'manager' | 'viewer') =>
                    setFormData({ ...formData, role: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin (Tam Yetki)</SelectItem>
                    <SelectItem value="manager">Manager (Yönetim)</SelectItem>
                    <SelectItem value="viewer">Viewer (Sadece Görüntüleme)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Mağazalar *</Label>
                <div className="border rounded-md p-4 space-y-3 max-h-48 overflow-y-auto">
                  {loading ? (
                    <div className="text-sm text-muted-foreground">Yükleniyor...</div>
                  ) : stores.length === 0 ? (
                    <div className="text-sm text-muted-foreground">
                      Önce mağaza eklemelisiniz
                    </div>
                  ) : (
                    stores.map((store) => (
                      <div key={store.id} className="flex items-center space-x-2">
                        <Checkbox
                          id={store.id}
                          checked={formData.selectedStores.includes(store.id)}
                          onCheckedChange={() => handleStoreToggle(store.id)}
                        />
                        <label
                          htmlFor={store.id}
                          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                        >
                          {store.name}
                        </label>
                      </div>
                    ))
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Kullanıcının erişebileceği mağazaları seçin
                </p>
              </div>

              <Button type="submit" className="w-full" disabled={submitting || stores.length === 0}>
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Oluşturuluyor...
                  </>
                ) : (
                  <>
                    <Plus className="mr-2 h-4 w-4" />
                    Kullanıcı Oluştur
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Mevcut Kullanıcılar */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Mevcut Kullanıcılar
            </CardTitle>
            <CardDescription>
              Sistemdeki tüm kullanıcılar
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : users.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                Henüz kullanıcı eklenmemiş
              </div>
            ) : (
              <div className="space-y-4">
                {users.map((user) => (
                  <div
                    key={user.id}
                    className="border rounded-lg p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-medium">
                          {user.user_metadata.full_name || 'İsimsiz'}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {user.email}
                        </div>
                      </div>
                      <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                    </div>

                    {user.stores && user.stores.length > 0 && (
                      <div className="pt-2 border-t">
                        <div className="text-xs font-medium text-muted-foreground mb-2">
                          Mağazalar:
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {user.stores.map((store, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary"
                            >
                              {store.store_name}
                              <span className="ml-1 text-muted-foreground">
                                ({store.role})
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
