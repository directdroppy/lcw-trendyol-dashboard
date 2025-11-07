export interface TrendyolProduct {
  barcode: string
  title: string
  productMainId: string
  brandId: number
  categoryId: number
  quantity: number
  stockCode: string
  dimensionalWeight: number
  description: string
  currencyType: string
  listPrice: number
  salePrice: number
  vatRate: number
  cargoCompanyId: number
  images: TrendyolImage[]
  attributes: TrendyolAttribute[]
}

export interface TrendyolImage {
  url: string
}

export interface TrendyolAttribute {
  attributeId: number
  attributeValueId: number
  customAttributeValue?: string
}

export interface TrendyolBatchRequest {
  items: TrendyolProduct[]
}

export interface TrendyolBatchResponse {
  batchRequestId: string
  items: TrendyolBatchItem[]
}

export interface TrendyolBatchItem {
  barcode: string
  status: 'SUCCESS' | 'ERROR'
  failureReasons?: string[]
}

export interface TrendyolOrder {
  orderNumber: string
  orderDate: number
  shipmentAddress: {
    firstName: string
    lastName: string
    address1: string
    city: string
    district: string
  }
  lines: TrendyolOrderLine[]
  grossAmount: number
  totalPrice: number
}

export interface TrendyolOrderLine {
  barcode: string
  productName: string
  productSize: string
  quantity: number
  price: number
  amount: number
}

export interface TrendyolStockUpdate {
  barcode: string
  quantity: number
}

export interface TrendyolPriceUpdate {
  barcode: string
  salePrice: number
  listPrice: number
}

export interface TrendyolCategory {
  id: number
  name: string
  parentId?: number
  subCategories?: TrendyolCategory[]
}
