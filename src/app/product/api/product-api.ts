import { Category } from '../../core/model/category';
import { Product, ProductStatus } from '../../core/model/product';

/*
 * The products API as the backend writes it, and the one place that turns it into the app's Product.
 * Responses carry prices as strings ("1999.90", BigDecimal#toString), so "10.00" + "5.00" would make
 * "10.005.00" and sorting would be alphabetical (B10). The app only ever sees numbers.
 */

/** CatalogProductResponseDTO: GET /products, what every profile sees. No cost price, no status. */
export interface CatalogProductResponse {
  id: string;
  name: string;
  description: string | null;
  unitPurchaseSale: string;
  category: Category;
}

/** ProductResponseDTO: GET /admin/products, the ADMIN's view. */
export interface ProductResponse extends CatalogProductResponse {
  unitPurchasePrice: string | null;
  status: ProductStatus;
}

/** ProductRequestDTO: POST and PUT /admin/products. Prices go as JSON numbers, read as BigDecimal. */
export interface ProductRequest {
  name: string;
  description?: string;
  unitPurchasePrice?: number;
  unitPurchaseSale: number;
  category: Category;
}

/** A price from the API as a number; undefined when missing or not a number, never NaN. */
export function parsePrice(value: string | number | null | undefined): number | undefined {
  if (value === null || value === undefined || value === '') {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function toProduct(response: CatalogProductResponse | ProductResponse): Product {
  const product: Product = {
    id: response.id,
    name: response.name,
    description: response.description ?? undefined,
    // the sale price is required by the API: 0 only if it ever sent something unreadable
    unitPurchaseSale: parsePrice(response.unitPurchaseSale) ?? 0,
    category: response.category
  };
  if ('status' in response) {
    product.unitPurchasePrice = parsePrice(response.unitPurchasePrice);
    product.status = response.status;
  }
  return product;
}

/** Only the fields the API takes: id and status are in the URL or have endpoints of their own. */
export function toProductRequest(product: Product): ProductRequest {
  return {
    name: product.name,
    description: product.description,
    unitPurchasePrice: product.unitPurchasePrice,
    unitPurchaseSale: product.unitPurchaseSale,
    category: product.category
  };
}
