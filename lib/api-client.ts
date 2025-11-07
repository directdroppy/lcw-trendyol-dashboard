'use client'

import { useStore } from '@/contexts/StoreContext'

/**
 * API Client with automatic store_id header injection
 * All client components should use this instead of fetch() for API calls
 */

export interface ApiClientOptions extends RequestInit {
  storeId?: string | null
}

export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  details?: any
  message?: string
}

/**
 * Fetch wrapper that automatically adds X-Store-ID header
 * Usage in components: import { apiClient } from '@/lib/api-client'
 *                     const data = await apiClient.get('/api/urunler', { storeId })
 */
export const apiClient = {
  async request(url: string, options: ApiClientOptions = {}) {
    const { storeId, headers, ...restOptions } = options

    const requestHeaders: HeadersInit = {
      'Content-Type': 'application/json',
      ...(headers || {}),
    }

    // Add X-Store-ID header if provided (backend expects this exact case)
    if (storeId) {
      requestHeaders['X-Store-ID'] = storeId
    }

    const response = await fetch(url, {
      ...restOptions,
      headers: requestHeaders,
    })

    return response
  },

  async get(url: string, options: ApiClientOptions = {}) {
    return this.request(url, { ...options, method: 'GET' })
  },

  async post(url: string, body?: any, options: ApiClientOptions = {}) {
    return this.request(url, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    })
  },

  async put(url: string, body?: any, options: ApiClientOptions = {}) {
    return this.request(url, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    })
  },

  async delete(url: string, options: ApiClientOptions = {}) {
    return this.request(url, { ...options, method: 'DELETE' })
  },
}

/**
 * Helper hook to get apiClient with store context
 * Usage: const api = useApiClient()
 *        const response = await api.get('/api/urunler')
 */
export function useApiClient() {
  if (typeof window === 'undefined') {
    throw new Error('useApiClient can only be used in client components')
  }

  // Get store ID from StoreContext
  const { selectedStoreId } = useStore()

  return {
    get: (url: string, options: Omit<ApiClientOptions, 'storeId'> = {}) =>
      apiClient.get(url, { ...options, storeId: selectedStoreId }),
    post: (url: string, body?: any, options: Omit<ApiClientOptions, 'storeId'> = {}) =>
      apiClient.post(url, body, { ...options, storeId: selectedStoreId }),
    put: (url: string, body?: any, options: Omit<ApiClientOptions, 'storeId'> = {}) =>
      apiClient.put(url, body, { ...options, storeId: selectedStoreId }),
    delete: (url: string, options: Omit<ApiClientOptions, 'storeId'> = {}) =>
      apiClient.delete(url, { ...options, storeId: selectedStoreId }),
  }
}

/**
 * Trendyol API Client - Özel olarak Trendyol API'leri için
 * Otomatik X-Store-ID header ekleme + JSON parsing + error handling
 *
 * Kullanım:
 * ```tsx
 * const api = useTrendyolAPI()
 *
 * // Credentials getir
 * const result = await api.get('/credentials')
 * if (result.success) {
 *   console.log(result.data.credentials)
 * }
 *
 * // Smart upload
 * const upload = await api.post('/smart-upload', { urunIds: [1, 2, 3] })
 * if (upload.success) {
 *   console.log('Yükleme başarılı:', upload.data.summary)
 * } else {
 *   console.error('Hata:', upload.error)
 * }
 * ```
 */
export function useTrendyolAPI() {
  const { selectedStoreId } = useStore()

  /**
   * Response handler - JSON parse + error handling
   */
  const handleResponse = async <T = any>(
    response: Response
  ): Promise<ApiResponse<T>> => {
    const text = await response.text()

    try {
      const data = JSON.parse(text)

      if (!response.ok) {
        return {
          success: false,
          error: data.error || `HTTP ${response.status}`,
          details: data.details || data
        }
      }

      return {
        success: true,
        ...data
      }
    } catch {
      // JSON parse hatası
      if (!response.ok) {
        return {
          success: false,
          error: `HTTP ${response.status}: ${text || 'Yanıt alınamadı'}`,
          details: { status: response.status, body: text }
        }
      }

      return {
        success: true,
        data: text as any
      }
    }
  }

  /**
   * Base request fonksiyonu
   */
  const request = async (
    endpoint: string,
    options: ApiClientOptions = {}
  ): Promise<Response> => {
    if (!selectedStoreId) {
      throw new Error('Mağaza seçilmedi. Lütfen bir mağaza seçin.')
    }

    // Endpoint'i normalize et
    const normalizedEndpoint = endpoint.startsWith('/trendyol')
      ? `/api${endpoint}`
      : endpoint.startsWith('/')
      ? `/api/trendyol${endpoint}`
      : `/api/trendyol/${endpoint}`

    return apiClient.request(normalizedEndpoint, {
      ...options,
      storeId: selectedStoreId
    })
  }

  return {
    /**
     * GET isteği (JSON parsed)
     */
    get: async <T = any>(
      endpoint: string,
      options: Omit<ApiClientOptions, 'storeId'> = {}
    ): Promise<ApiResponse<T>> => {
      const response = await request(endpoint, { ...options, method: 'GET' })
      return handleResponse<T>(response)
    },

    /**
     * POST isteği (JSON parsed)
     */
    post: async <T = any>(
      endpoint: string,
      body?: any,
      options: Omit<ApiClientOptions, 'storeId'> = {}
    ): Promise<ApiResponse<T>> => {
      const response = await request(endpoint, {
        ...options,
        method: 'POST',
        body: body ? JSON.stringify(body) : undefined
      })
      return handleResponse<T>(response)
    },

    /**
     * PUT isteği (JSON parsed)
     */
    put: async <T = any>(
      endpoint: string,
      body?: any,
      options: Omit<ApiClientOptions, 'storeId'> = {}
    ): Promise<ApiResponse<T>> => {
      const response = await request(endpoint, {
        ...options,
        method: 'PUT',
        body: body ? JSON.stringify(body) : undefined
      })
      return handleResponse<T>(response)
    },

    /**
     * DELETE isteği (JSON parsed)
     */
    delete: async <T = any>(
      endpoint: string,
      options: Omit<ApiClientOptions, 'storeId'> = {}
    ): Promise<ApiResponse<T>> => {
      const response = await request(endpoint, { ...options, method: 'DELETE' })
      return handleResponse<T>(response)
    },

    /**
     * Raw response (özel durumlar için)
     */
    raw: async (
      endpoint: string,
      options: Omit<ApiClientOptions, 'storeId'> = {}
    ): Promise<Response> => {
      return request(endpoint, options)
    },

    /**
     * Seçili store ID'sini döndür
     */
    getStoreId: () => selectedStoreId
  }
}
