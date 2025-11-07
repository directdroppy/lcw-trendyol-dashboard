# Trendyol API Entegrasyon Düzeltmeleri ve İyileştirmeler

Bu dokümantasyon, Trendyol API entegrasyonunda yapılan tüm düzeltmeleri ve eklenen yeni özellikleri detaylandırır.

## 📋 İçindekiler

1. [Düzeltilen Kritik Hatalar](#düzeltilen-kritik-hatalar)
2. [Eklenen Yeni Özellikler](#eklenen-yeni-özellikler)
3. [API Endpoint'leri](#api-endpointleri)
4. [Kullanım Örnekleri](#kullanım-örnekleri)
5. [Önemli Notlar](#önemli-notlar)

---

## 🔴 Düzeltilen Kritik Hatalar

### 1. trendyol-api.ts - Base URL ve Endpoint Düzeltmesi

**Sorun:** Yanlış base URL ve endpoint formatları kullanılıyordu.

**Önceki Kod:**
```typescript
const TRENDYOL_API_URL = 'https://apigw.trendyol.com/sapigw'
// Endpoint: /suppliers/{supplierId}/v2/products ❌
```

**Düzeltilmiş Kod:**
```typescript
const TRENDYOL_API_URL = 'https://api.trendyol.com'
// Endpoint: /integration/product/sellers/{supplierId}/products ✅
```

**Etkilenen Methodlar:**
- `uploadProducts()` ✅ Düzeltildi
- `updateStock()` ✅ Düzeltildi
- `updatePrice()` ✅ Düzeltildi
- `getOrders()` ✅ Düzeltildi
- `getBatchRequestStatus()` ✅ Düzeltildi
- `getProduct()` ✅ Düzeltildi

**Yeni Eklenen Methodlar:**
- `updateProducts()` - Ürün güncelleme (PUT)
- `deleteProducts()` - Ürün silme (DELETE)
- `searchBrand()` - Marka arama
- `getBrands()` - Tüm markaları getir
- `getCategories()` - Kategori listesi
- `getCategoryAttributes()` - Kategori özellikleri

---

### 2. smart-upload/route.ts - Görsel Format Düzeltmesi

**Sorun:** Trendyol API **string array** bekliyor (object array değil).

**ÖNEMLİ:** Postman collection yanıltıcı olabilir, gerçek API string array istiyor!

**Doğru Format:**
```typescript
const images = urun.resimler.slice(0, 5) // ["url1", "url2"] ✅
```

**Yanlış Format (Kullanmayın):**
```typescript
const images = urun.resimler.slice(0, 5).map((url: string) => ({ url }))
// [{ url: "url1" }, { url: "url2" }] ❌ JSON parse error!
```

**Dosya:** `app/api/trendyol/smart-upload/route.ts` (Line 301)
**Hata:** `Cannot deserialize instance of java.lang.String out of START_OBJECT token`

---

### 3. upload/route.ts - Supabase Client Hatası

**Sorun:** `supabase` değişkeni tanımsız olarak kullanılıyordu.

**Düzeltme:**
- `createClient()` import edildi ve kullanıldı
- `@deprecated` etiketi eklendi
- Kullanıcıları `upload-products` veya `smart-upload` kullanmaya yönlendiren açıklama eklendi

**Dosya:** `app/api/trendyol/upload/route.ts`

---

## ✨ Eklenen Yeni Özellikler

### 1. Ürün Güncelleme Endpoint'i (PUT)

**Dosya:** `app/api/trendyol/update-product/route.ts`

**Endpoint:** `PUT /api/trendyol/update-product`

**Özellikler:**
- Mevcut ürünlerin güncellenmesi
- Başlık, açıklama, fiyat, kategori değişiklikleri
- Görsel ekleme/çıkarma
- Attribute güncelleme
- Batch desteği (1000 item/request)
- Otomatik mapping tablosu güncelleme

**Kullanım:**
```typescript
const response = await fetch('/api/trendyol/update-product', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    urunIds: [1, 2, 3],
    categoryId: 12345, // Opsiyonel
    brandId: 678,      // Opsiyonel
    cargoCompanyId: 10
  })
})
```

---

### 2. Ürün Silme Endpoint'i (DELETE)

**Dosya:** `app/api/trendyol/delete-products/route.ts`

**Endpoint:** `DELETE /api/trendyol/delete-products`

**Özellikler:**
- Trendyol'dan ürün kaldırma
- Barcode veya ürün ID ile silme
- Otomatik mapping tablosu temizleme
- Log kaydı

**Kullanım:**
```typescript
// Barcode ile silme
const response = await fetch('/api/trendyol/delete-products', {
  method: 'DELETE',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    barcodes: ['LCW-12345-S', 'LCW-12345-M']
  })
})

// Ürün ID ile silme
const response = await fetch('/api/trendyol/delete-products', {
  method: 'DELETE',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    urunIds: [1, 2, 3]
  })
})
```

---

### 3. Batch Status Kontrol Endpoint'i

**Dosya:** `app/api/trendyol/batch-status/route.ts`

**Endpoint:** `GET /api/trendyol/batch-status?batchRequestId={id}`

**Özellikler:**
- Batch request durumu kontrolü
- Başarılı/başarısız item sayıları
- Hata detayları
- Trendyol response detayları

**Kullanım:**
```typescript
// Trendyol batch status kontrolü
const response = await fetch(
  '/api/trendyol/batch-status?batchRequestId=abc-123-def',
  { method: 'GET' }
)

const data = await response.json()
console.log(data.summary) // { total: 100, success: 95, failed: 5 }
console.log(data.errors)  // Hata detayları
```

**POST Method:**
```typescript
// Local log kayıtlarını getir
const response = await fetch('/api/trendyol/batch-status', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ batchId: 'local-uuid' })
})
```

---

### 4. Webhook Yönetimi Endpoint'leri

#### 4.1 Webhook CRUD İşlemleri

**Dosya:** `app/api/trendyol/webhooks/route.ts`

**Desteklenen Event Tipleri:**
- `CREATED` - Sipariş oluşturulduğunda
- `PICKING` - Hazırlanma aşamasında
- `CANCELLED` - İptal edildiğinde

**Webhook Listele:**
```typescript
const response = await fetch('/api/trendyol/webhooks', {
  method: 'GET'
})
```

**Webhook Oluştur:**
```typescript
const response = await fetch('/api/trendyol/webhooks', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: 'https://yourdomain.com/webhook',
    authenticationType: 'API_KEY',
    apiKey: 'your-secret-key',
    subscribedStatuses: ['CREATED', 'PICKING', 'CANCELLED']
  })
})
```

**Webhook Güncelle:**
```typescript
const response = await fetch('/api/trendyol/webhooks?webhookId=123', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: 'https://new-url.com/webhook',
    subscribedStatuses: ['CREATED']
  })
})
```

**Webhook Sil:**
```typescript
const response = await fetch('/api/trendyol/webhooks?webhookId=123', {
  method: 'DELETE'
})
```

#### 4.2 Webhook Aktif/Pasif Etme

**Dosya:** `app/api/trendyol/webhooks/toggle/route.ts`

**Webhook Aktifleştir:**
```typescript
const response = await fetch(
  '/api/trendyol/webhooks/toggle?webhookId=123&action=activate',
  { method: 'POST' }
)
```

**Webhook Pasifleştir:**
```typescript
const response = await fetch(
  '/api/trendyol/webhooks/toggle?webhookId=123&action=deactivate',
  { method: 'POST' }
)
```

---

## 📡 API Endpoint'leri Özet

### Mevcut ve Düzeltilmiş Endpoint'ler

| Endpoint | Method | Durum | Açıklama |
|----------|--------|-------|----------|
| `/api/trendyol/upload-products` | POST | ✅ İyi | Varyant sistemi ile ürün yükleme |
| `/api/trendyol/smart-upload` | POST | ✅ Düzeltildi | Otomatik kategori eşleştirme ile yükleme |
| `/api/trendyol/products` | GET | ✅ İyi | Trendyol envanterinden ürün listele |
| `/api/trendyol/inventory` | GET | ✅ İyi | Envanter kontrolü |
| `/api/trendyol/update-inventory` | POST | ✅ İyi | Stok ve fiyat güncelleme |
| `/api/trendyol/upload` | POST | ⚠️ Deprecated | Edge Function kullanıyor, diğerlerini kullanın |

### Yeni Eklenen Endpoint'ler

| Endpoint | Method | Açıklama |
|----------|--------|----------|
| `/api/trendyol/update-product` | PUT | Ürün bilgilerini güncelleme |
| `/api/trendyol/delete-products` | DELETE | Ürün silme |
| `/api/trendyol/batch-status` | GET | Batch durumu kontrolü (Trendyol) |
| `/api/trendyol/batch-status` | POST | Local batch log kayıtları |
| `/api/trendyol/webhooks` | GET | Webhook listele |
| `/api/trendyol/webhooks` | POST | Webhook oluştur |
| `/api/trendyol/webhooks` | PUT | Webhook güncelle |
| `/api/trendyol/webhooks` | DELETE | Webhook sil |
| `/api/trendyol/webhooks/toggle` | POST | Webhook aktif/pasif |

### Referans Endpoint'leri (Değişiklik Yok)

| Endpoint | Method | Açıklama |
|----------|--------|----------|
| `/api/trendyol/brands` | POST | Marka listesi |
| `/api/trendyol/categories` | POST | Kategori listesi |
| `/api/trendyol/category-attributes` | POST | Kategori özellikleri |
| `/api/trendyol/test-connection` | POST | API bağlantı testi |
| `/api/trendyol/credentials` | GET/POST/DELETE | Credential yönetimi |

---

## 💡 Kullanım Örnekleri

### Örnek 1: Ürün Yükleme Workflow

```typescript
// 1. Ürünleri yükle
const uploadResponse = await fetch('/api/trendyol/upload-products', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    urunIds: [1, 2, 3],
    categoryId: 12345,
    brandId: 678
  })
})

const uploadData = await uploadResponse.json()
const batchId = uploadData.batchId

// 2. Batch durumunu kontrol et (5 saniye sonra)
setTimeout(async () => {
  const statusResponse = await fetch(
    `/api/trendyol/batch-status?batchRequestId=${batchId}`
  )
  const statusData = await statusResponse.json()

  console.log('Başarılı:', statusData.summary.success)
  console.log('Başarısız:', statusData.summary.failed)
  console.log('Hatalar:', statusData.errors)
}, 5000)
```

### Örnek 2: Webhook Kurulumu

```typescript
// 1. Webhook oluştur
const createResponse = await fetch('/api/trendyol/webhooks', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: 'https://myapp.com/api/trendyol-webhook',
    authenticationType: 'API_KEY',
    apiKey: process.env.WEBHOOK_SECRET,
    subscribedStatuses: ['CREATED', 'CANCELLED']
  })
})

const webhookData = await createResponse.json()
const webhookId = webhookData.webhook.id

// 2. Webhook'u aktifleştir
await fetch(
  `/api/trendyol/webhooks/toggle?webhookId=${webhookId}&action=activate`,
  { method: 'POST' }
)
```

### Örnek 3: Ürün Güncelleme

```typescript
// Fiyat veya kategori değişikliği
const updateResponse = await fetch('/api/trendyol/update-product', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    urunIds: [1, 2, 3],
    categoryId: 67890, // Yeni kategori
    brandId: 111       // Yeni marka
  })
})

const updateData = await updateResponse.json()
console.log(`${updateData.updatedCount} varyant güncellendi`)
```

---

## ⚠️ Önemli Notlar

### 1. Batch İşlemler ve Async Yapı

Trendyol API **asenkron** çalışır. Ürün yükleme/güncelleme işlemleri hemen tamamlanmaz.

```typescript
// ❌ YANLIŞ
const upload = await fetch('/api/trendyol/upload-products', {...})
const products = await fetch('/api/trendyol/products') // Henüz yüklenmemiş olabilir!

// ✅ DOĞRU
const upload = await fetch('/api/trendyol/upload-products', {...})
const { batchRequestId } = await upload.json()

// Batch status kontrol et
setTimeout(async () => {
  const status = await fetch(`/api/trendyol/batch-status?batchRequestId=${batchRequestId}`)
  // Status: COMPLETED ise ürünler yüklenmiştir
}, 5000)
```

### 2. Görsel Formatı

⚠️ **ÖNEMLİ:** Trendyol API **string array** formatı bekler (Postman collection yanıltıcı olabilir):

```typescript
// ✅ DOĞRU
images: ["https://...", "https://..."]

// ❌ YANLIŞ (JSON parse error verir!)
images: [
  { url: "https://..." },
  { url: "https://..." }
]
```

**Hata Mesajı:**
```
Cannot deserialize instance of java.lang.String out of START_OBJECT token
```

### 3. Varyant Sistemi

Her beden için **ayrı ürün** (varyant) oluşturulur:

- Aynı `productMainId` ile gruplanır
- Her varyantın **unique barcode**'u olmalı
- Format: `{STORE_PREFIX}-{URUN_KODU}-{BEDEN}`

### 4. Store Bazlı Çalışma

Tüm endpoint'ler **store bazlı** çalışır:

- Header'da `x-store-id` gönderilmeli
- Cookie'de `store_id` olmalı
- Credentials, mapping, fiyat aralıkları store özel

### 5. Rate Limiting

Trendyol API rate limit uygular:

- Çok fazla istek göndermekten kaçının
- Batch işlemleri tercih edin
- Hata durumunda retry logic ekleyin

### 6. TLS Gereksinimleri

⚠️ **ÖNEMLİ:** Trendyol API **TLS 1.2 ve üzeri** gerektirir.

---

## 🔍 Test Checklist

Tüm endpoint'leri test etmek için:

- [ ] Ürün yükleme (upload-products)
- [ ] Smart upload (smart-upload)
- [ ] Ürün güncelleme (update-product)
- [ ] Ürün silme (delete-products)
- [ ] Batch status kontrolü (batch-status)
- [ ] Stok/fiyat güncelleme (update-inventory)
- [ ] Webhook oluşturma (webhooks POST)
- [ ] Webhook listeleme (webhooks GET)
- [ ] Webhook güncelleme (webhooks PUT)
- [ ] Webhook silme (webhooks DELETE)
- [ ] Webhook toggle (webhooks/toggle)

---

## 📚 Referanslar

- **Trendyol API Dokümantasyonu:** [Trendyol Entegrasyon](https://developers.trendyol.com/)
- **Postman Collection (Marketplace):** Postman workspace'inize ekleyebilirsiniz
- **Postman Collection (Webhook):** Postman workspace'inize ekleyebilirsiniz

---

## 📝 Changelog

### 2025-01-04
- ✅ trendyol-api.ts base URL ve endpoint düzeltmesi
- ✅ smart-upload görsel formatı düzeltmesi
- ✅ upload/route.ts supabase client hatası düzeltmesi
- ✨ PUT endpoint eklendi (ürün güncelleme)
- ✨ DELETE endpoint eklendi (ürün silme)
- ✨ Batch status endpoint eklendi
- ✨ Webhook CRUD endpoint'leri eklendi
- ✨ Webhook toggle endpoint eklendi
- 📚 Kapsamlı dokümantasyon oluşturuldu

---

**Son Güncelleme:** 2025-01-04
**Durum:** ✅ Production Ready
