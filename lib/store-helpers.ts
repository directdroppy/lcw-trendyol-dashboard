import { NextRequest } from 'next/server'

/**
 * Extract and validate store_id from request headers
 * Frontend should send 'x-store-id' header with selected store ID
 */
export function getStoreIdFromRequest(request: NextRequest | Request): string | null {
  if (request instanceof NextRequest) {
    return request.headers.get('x-store-id')
  }

  // For regular Request objects
  const headers = request.headers
  return headers.get('x-store-id')
}

/**
 * Validate that store_id exists in request
 * Returns error response data if invalid
 */
export function validateStoreId(storeId: string | null): { valid: boolean; error?: string } {
  if (!storeId) {
    return {
      valid: false,
      error: 'Store ID gerekli. Lütfen bir mağaza seçin.'
    }
  }

  return { valid: true }
}
