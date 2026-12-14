import { Category } from './category';

/** ACTIVE is for sale; INACTIVE is out of the catalog and of new orders. A product is never deleted. */
export type ProductStatus = 'ACTIVE' | 'INACTIVE';

/**
 * A product of the catalog, as the app uses it: prices are numbers. The API sends them as strings;
 * core/api/product-api.ts converts. Its stock is not here: see Inventory.
 */
export interface Product {
  id: string;
  name: string;
  description?: string;
  /** Cost price: only the ADMIN view (/admin/products) has it. */
  unitPurchasePrice?: number;
  unitPurchaseSale: number;
  category: Category;
  /** Only the ADMIN view (/admin/products) has it. */
  status?: ProductStatus;
}

/** A product still to be created: the API gives it the id and the status. */
export type NewProduct = Omit<Product, 'id' | 'status'>;
