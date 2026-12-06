/** Stock of one product, from /admin/inventory: available = physical - reserved. */
export interface Inventory {
  productId: string;
  /** units on the shelf */
  physical: number;
  /** units held for orders */
  reserved: number;
  /** units that can still be sold */
  available: number;
}
