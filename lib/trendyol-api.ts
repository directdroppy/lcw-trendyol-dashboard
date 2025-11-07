import {
  TrendyolProduct,
  TrendyolBatchResponse,
  TrendyolStockUpdate,
  TrendyolPriceUpdate,
  TrendyolOrder,
} from '@/types/trendyol'

// Trendyol API Base URL - Resmi dokümantasyondan
const TRENDYOL_API_URL = process.env.TRENDYOL_BASE_URL || 'https://api.trendyol.com'
const SUPPLIER_ID = process.env.TRENDYOL_SUPPLIER_ID || ''
const API_KEY = process.env.TRENDYOL_API_KEY || ''
const API_SECRET = process.env.TRENDYOL_API_SECRET || ''

class TrendyolAPI {
  private baseUrl: string
  private supplierId: string
  private auth: string

  constructor() {
    this.baseUrl = TRENDYOL_API_URL
    this.supplierId = SUPPLIER_ID
    this.auth = Buffer.from(`${API_KEY}:${API_SECRET}`).toString('base64')
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`

    const response = await fetch(url, {
      ...options,
      headers: {
        'Authorization': `Basic ${this.auth}`,
        'Content-Type': 'application/json',
        'User-Agent': 'LCW-Trendyol-Integration/1.0',
        ...options.headers,
      },
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Trendyol API Error: ${response.status} - ${errorText}`)
    }

    return response.json()
  }

  /**
   * Toplu ürün yükleme
   * Endpoint: POST /integration/product/sellers/{supplierId}/products
   */
  async uploadProducts(products: TrendyolProduct[]): Promise<TrendyolBatchResponse> {
    return this.request<TrendyolBatchResponse>(
      `/integration/product/sellers/${this.supplierId}/products`,
      {
        method: 'POST',
        body: JSON.stringify({ items: products }),
      }
    )
  }

  /**
   * Stok ve fiyat güncelleme
   * Endpoint: POST /integration/inventory/sellers/{supplierId}/products/price-and-inventory
   */
  async updateStock(items: TrendyolStockUpdate[]): Promise<void> {
    return this.request(
      `/integration/inventory/sellers/${this.supplierId}/products/price-and-inventory`,
      {
        method: 'POST',
        body: JSON.stringify({ items }),
      }
    )
  }

  /**
   * Fiyat güncelleme (updateStock ile aynı endpoint)
   * Endpoint: POST /integration/inventory/sellers/{supplierId}/products/price-and-inventory
   */
  async updatePrice(items: TrendyolPriceUpdate[]): Promise<void> {
    return this.request(
      `/integration/inventory/sellers/${this.supplierId}/products/price-and-inventory`,
      {
        method: 'POST',
        body: JSON.stringify({ items }),
      }
    )
  }

  /**
   * Siparişleri getir
   * Endpoint: GET /integration/sellers/{supplierId}/orders
   */
  async getOrders(params: {
    startDate?: number
    endDate?: number
    page?: number
    size?: number
    status?: string
  } = {}): Promise<{ content: TrendyolOrder[] }> {
    const queryParams = new URLSearchParams()

    if (params.startDate) queryParams.append('startDate', params.startDate.toString())
    if (params.endDate) queryParams.append('endDate', params.endDate.toString())
    if (params.page) queryParams.append('page', params.page.toString())
    if (params.size) queryParams.append('size', params.size.toString())
    if (params.status) queryParams.append('status', params.status)

    const query = queryParams.toString()
    const endpoint = `/integration/sellers/${this.supplierId}/orders${query ? `?${query}` : ''}`

    return this.request(endpoint)
  }

  /**
   * Batch durumunu kontrol et
   * Endpoint: GET /integration/product/sellers/{supplierId}/products/batch-requests/{batchRequestId}
   */
  async getBatchRequestStatus(batchRequestId: string): Promise<TrendyolBatchResponse> {
    return this.request(
      `/integration/product/sellers/${this.supplierId}/products/batch-requests/${batchRequestId}`
    )
  }

  /**
   * Ürün detaylarını getir (barcode ile)
   * Endpoint: GET /integration/product/sellers/{supplierId}/products?barcode={barcode}
   */
  async getProduct(barcode: string): Promise<any> {
    return this.request(
      `/integration/product/sellers/${this.supplierId}/products?barcode=${barcode}`
    )
  }

  /**
   * Ürün güncelleme
   * Endpoint: PUT /integration/product/sellers/{supplierId}/products
   */
  async updateProducts(products: TrendyolProduct[]): Promise<TrendyolBatchResponse> {
    return this.request<TrendyolBatchResponse>(
      `/integration/product/sellers/${this.supplierId}/products`,
      {
        method: 'PUT',
        body: JSON.stringify({ items: products }),
      }
    )
  }

  /**
   * Ürün silme
   * Endpoint: DELETE /integration/product/sellers/{supplierId}/products
   * @param barcodes - Silinecek ürünlerin barcode listesi
   */
  async deleteProducts(barcodes: string[]): Promise<void> {
    return this.request(
      `/integration/product/sellers/${this.supplierId}/products`,
      {
        method: 'DELETE',
        body: JSON.stringify({ items: barcodes }),
      }
    )
  }

  /**
   * Marka arama
   * Endpoint: GET /integration/product/brands?name={brandName}
   */
  async searchBrand(brandName: string): Promise<any> {
    return this.request(
      `/integration/product/brands?name=${encodeURIComponent(brandName)}`
    )
  }

  /**
   * Tüm markaları getir
   * Endpoint: GET /integration/product/brands
   */
  async getBrands(): Promise<any> {
    return this.request('/integration/product/brands')
  }

  /**
   * Kategori listesini getir
   * Endpoint: GET /integration/product/product-categories
   */
  async getCategories(): Promise<any> {
    return this.request('/integration/product/product-categories')
  }

  /**
   * Kategori özelliklerini getir
   * Endpoint: GET /integration/product/product-categories/{categoryId}/attributes
   */
  async getCategoryAttributes(categoryId: number): Promise<any> {
    return this.request(
      `/integration/product/product-categories/${categoryId}/attributes`
    )
  }
}

export const trendyolAPI = new TrendyolAPI()
