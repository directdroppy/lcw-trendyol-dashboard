# LC Waikiki → Trendyol Dropshipping Dashboard

Modern Next.js 15 dashboard for managing LC Waikiki product scraping and Trendyol marketplace operations.

## 🚀 Features

### Product Management
- **990+ Products** collected from LC Waikiki via automated scrapers
- Advanced filtering: category, stock status, Trendyol status, detail status
- Bulk selection with checkboxes for multi-product operations
- Real-time pagination (50 products per page)
- Detailed product views with image galleries and size/stock breakdown

### Trendyol Integration
- **Bulk Upload Wizard**: 4-step process for uploading products
- **Inventory Tracking**: Separate page showing which products are on Trendyol
- **Order Management**: Track orders with direct purchase links for dropshipping
- **API Configuration**: Manage Trendyol Seller API credentials
- **Price Calculator**: Automatic pricing with KDV, commission, and profit margin

### Pricing System
```
Liste Fiyatı = LC Waikiki Fiyat + KDV (20%)
Komisyon = Liste Fiyatı × Komisyon Oranı (15%)
Hedef Kar = Liste Fiyatı × Kar Marjı (30%)
Satış Fiyatı = Liste Fiyatı + Komisyon + Hedef Kar
```

### Remote Scraper System
- **Location**: Oracle Cloud (Erzurum) - IP: 129.154.240.190
- **Scripts**:
  - `mass_initial_scraper_v2.js` - Stok ve kategori toplama (3 workers)
  - `auto_detail_collector.js` - Ürün detaylarını otomatik toplama
- **Technology**: Node.js + Playwright + 32 Proxy Pool
- **Process Manager**: PM2

## 🛠️ Tech Stack

- **Next.js 15** - App Router, Server Components, Turbopack
- **TypeScript** - Full type safety
- **Supabase** - PostgreSQL database (eu-central-1)
- **shadcn/ui** - Modern UI components
- **Tailwind CSS v4** - Styling
- **Trendyol Seller API** - Marketplace integration
- **date-fns** - Date formatting (Turkish locale)

## 📦 Installation

```bash
# Clone the repository
cd lcw-trendyol-dashboard

# Install dependencies
npm install

# Configure environment variables
cp .env.example .env.local
# Edit .env.local with your credentials

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## 🔑 Environment Variables

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://vdbzagtvnyombfqcrmnh.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here

# Trendyol API
TRENDYOL_SUPPLIER_ID=your_supplier_id
TRENDYOL_API_KEY=your_api_key
TRENDYOL_API_SECRET=your_api_secret
```

## 📊 Database Schema

### urunler table (Products)
- `id` - UUID primary key
- `lcw_urun_kodu` - LC Waikiki product code
- `baslik` - Product title
- `kategori` - Category array (JSONB)
- `lcw_fiyat` - LC Waikiki price
- `kdv_orani` - VAT rate
- `resimler` - Images array (JSONB)
- `bedenler_stok` - Sizes/stock by store (JSONB)
- `trendyol_urun_id` - Trendyol product ID
- `trendyol_durum` - Status (beklemede/yuklendi/aktif/hata)
- `trendyol_batch_id` - Batch upload ID
- `hedef_kar_marji` - Target profit margin %
- `komisyon_orani` - Commission rate %

## 🎯 Usage

### 1. Monitor Scraper Status
Navigate to **Ayarlar** page to view:
- Scraper status (Aktif/Durduruldu)
- Products scraped count
- Database connection status
- Server information

### 2. Browse Products
Go to **Ürünler** page:
- Filter by category, stock, Trendyol status
- Search by title or product code
- Select multiple products with checkboxes
- View detailed product information

### 3. Upload to Trendyol
Go to **Trendyol → Toplu Yükleme**:
1. **Ürün Seçimi**: Select products to upload
2. **Fiyatlandırma**: Set profit margin and commission rate
3. **Onay**: Review selection and pricing
4. **Yükleme**: Upload and get batch request ID

### 4. Track Inventory
Go to **Trendyol → Envanter**:
- View all products uploaded to Trendyol
- Filter by status (Aktif/Onayda/Hatalı)
- See upload dates and Trendyol IDs

### 5. Manage Orders (Dropshipping)
Go to **Trendyol → Siparişler**:
- View incoming Trendyol orders
- Click "Satın Al" to purchase from LC Waikiki
- Use customer address from Trendyol panel
- Track order status

## 📁 Project Structure

```
lcw-trendyol-dashboard/
├── app/
│   ├── (dashboard)/
│   │   ├── page.tsx                    # Dashboard
│   │   ├── urunler/
│   │   │   ├── page.tsx               # Product inventory
│   │   │   └── [id]/page.tsx          # Product detail
│   │   ├── kategoriler/page.tsx       # Categories
│   │   ├── trendyol/
│   │   │   ├── envanter/page.tsx      # Trendyol inventory
│   │   │   ├── yukle/page.tsx         # Bulk upload
│   │   │   ├── siparisler/page.tsx    # Orders
│   │   │   └── ayarlar/page.tsx       # Trendyol settings
│   │   └── ayarlar/page.tsx           # System settings
│   └── api/
│       └── trendyol/
│           └── upload/route.ts        # Upload API
├── components/
│   ├── app-sidebar.tsx                # Navigation
│   ├── dashboard/
│   │   ├── product-filters.tsx        # Advanced filters
│   │   └── product-table-advanced.tsx # Product table
│   └── ui/                            # shadcn components
├── lib/
│   ├── supabase.ts                    # Supabase client
│   ├── trendyol-api.ts                # Trendyol API wrapper
│   └── price-calculator.ts            # Price calculation logic
└── types/
    ├── database.ts                     # Database types
    ├── product.ts                      # Product types
    └── trendyol.ts                     # Trendyol types
```

## 🔧 API Endpoints

### POST /api/trendyol/upload
Upload products to Trendyol in bulk

**Request Body:**
```json
{
  "productIds": [1, 2, 3],
  "karMarji": 30,
  "komisyonOrani": 15
}
```

**Response:**
```json
{
  "success": true,
  "batchRequestId": "TY123456789",
  "uploadedCount": 3,
  "productCount": 3,
  "errors": []
}
```

## 🌐 Remote Scraper Management

### SSH Access
```bash
ssh -i ssh-key.key ubuntu@129.154.240.190
```

### Check PM2 Processes
```bash
pm2 list
pm2 logs mass_initial_scraper_v2
pm2 logs auto_detail_collector
```

### Restart Scripts
```bash
pm2 restart mass_initial_scraper_v2
pm2 restart auto_detail_collector
```

## 📈 Pricing Examples

### Example 1: Kadın Giyim (Komisyon %15)
- LC Waikiki Fiyat: 300 TL
- KDV (%20): 60 TL
- **Liste Fiyatı**: 360 TL
- Komisyon (%15): 54 TL
- Kar Marjı (%30): 108 TL
- **Satış Fiyatı**: 522 TL
- **Net Kar**: 108 TL

### Example 2: Ev & Yaşam (Komisyon %18)
- LC Waikiki Fiyat: 500 TL
- KDV (%20): 100 TL
- **Liste Fiyatı**: 600 TL
- Komisyon (%18): 108 TL
- Kar Marjı (%30): 180 TL
- **Satış Fiyatı**: 888 TL
- **Net Kar**: 180 TL

## 🎨 Category Commission Rates

| Kategori | Komisyon |
|----------|----------|
| Kadın Giyim | %15 |
| Erkek Giyim | %15 |
| Çocuk Giyim | %15 |
| Bebek | %12 |
| Ev & Yaşam | %18 |
| Ayakkabı | %17 |
| Aksesuar | %16 |
| Spor & Outdoor | %15 |

## 🐛 Troubleshooting

### Scraper Not Working
1. SSH into server
2. Check PM2 logs: `pm2 logs`
3. Verify .env file has SUPABASE_ANON_KEY
4. Restart process: `pm2 restart <process_name>`

### Database Connection Error
1. Check NEXT_PUBLIC_SUPABASE_URL in .env.local
2. Verify NEXT_PUBLIC_SUPABASE_ANON_KEY is correct
3. Ensure Supabase project is not paused

### Trendyol Upload Fails
1. Go to Trendyol Ayarlar page
2. Click "Bağlantıyı Test Et"
3. Verify API credentials are correct
4. Check if products have required fields (baslik, resimler, fiyat)

## 📝 Notes

- Scrapers run 24/7 on Oracle Cloud server
- Database updates in real-time as scrapers collect data
- Product details collected automatically via auto_detail_collector
- Stock information updates via mass_initial_scraper_v2
- Trendyol uploads are batched for efficiency
- Dropshipping model: Order on Trendyol → Buy from LC Waikiki → Ship directly

## 🔗 Links

- **Dashboard**: http://localhost:3000
- **Supabase**: https://vdbzagtvnyombfqcrmnh.supabase.co
- **LC Waikiki**: https://www.lcw.com
- **Trendyol Seller**: https://seller.trendyol.com
- **Remote Server**: 129.154.240.190

## 👨‍💻 Development

```bash
# Run dev server with Turbopack
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Type check
npx tsc --noEmit

# Lint
npm run lint
```

## 📦 Dependencies

Key packages:
- `next@15.1.6` - React framework
- `@supabase/supabase-js` - Database client
- `@radix-ui/*` - UI primitives
- `tailwindcss@4.0.0` - Styling
- `date-fns` - Date utilities
- `lucide-react` - Icons
- `sonner` - Toast notifications

---

**Status**: ✅ Production Ready
**Products**: 990+ in database
**Last Updated**: January 2025
