/**
 * Pure utility functions for product calculations
 * Safe to use in both client and server components
 */

export function toplamStokHesapla(bedenler_stok: Record<string, any> | null): number {
  if (!bedenler_stok) return 0
  return Object.values(bedenler_stok).reduce((total, beden) => {
    const stok = beden.stok || beden.toplam_stok || 0
    return total + stok
  }, 0)
}
