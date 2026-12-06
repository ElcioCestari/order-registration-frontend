import { Category } from './category';

/** ACTIVE is for sale; INACTIVE is out of the catalog and of new orders. A product is never deleted. */
export type ProductStatus = 'ACTIVE' | 'INACTIVE';

/** A product of the catalog. Its stock is not here: see Inventory. */
export interface Product {
  id?: string;
  name: string;
  description?: string;
  /** Cost price: only the ADMIN view (/admin/products) has it. */
  unitPurchasePrice?: number;
  unitPurchaseSale: number;
  category: Category;
  registrationTime?: Date;
  /** Only the ADMIN view (/admin/products) has it. */
  status?: ProductStatus;
}
