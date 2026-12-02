import { Stock } from './stock';
import { Category } from './category';

/** ACTIVE is for sale; INACTIVE is out of the catalog and of new orders. A product is never deleted. */
export type ProductStatus = 'ACTIVE' | 'INACTIVE';

export interface Product {
  id?: string;
  name: string;
  description?: string;
  /** Cost price: only the ADMIN view (/admin/products) has it. */
  unitPurchasePrice?: number;
  unitPurchaseSale: number;
  category: Category;
  stock: Stock;
  registrationTime?: Date;
  haveInStock?: boolean;
  /** Only the ADMIN view (/admin/products) has it. */
  status?: ProductStatus;
}
