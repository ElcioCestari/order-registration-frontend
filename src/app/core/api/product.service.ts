import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Page } from '../model/page';
import { NewProduct, Product, ProductStatus } from '../model/product';
import { CatalogProductResponse, ProductResponse, toProduct, toProductRequest } from './product-api';

/**
 * The API serves products in two views: /products, the read-only catalog every profile sees (no cost price),
 * and /admin/products, the ADMIN management view (with the cost price) that also takes every write.
 * Every response goes through toProduct, so prices reach the app as numbers (B10).
 */
@Injectable({
  providedIn: 'root'
})
export class ProductService {
  private catalogUrl = `${environment.apiUrl}/products`;
  private adminUrl = `${environment.apiUrl}/admin/products`;
  constructor(private readonly http: HttpClient) {}

  save(product: NewProduct): Observable<Product> {
    return this.http.post<ProductResponse>(this.adminUrl, toProductRequest(product)).pipe(map(toProduct));
  }

  /**
   * What is for sale, as every profile sees it.
   *
   * @param page zero-based, as the API expects
   * @param sort fields, each with an optional direction: "unitPurchaseSale,desc,name"
   */
  readCatalog(size: number, page: number, sort: string): Observable<Page<Product>> {
    return this.http
      .get<Page<CatalogProductResponse>>(this.catalogUrl, { params: { size, page, sort } })
      .pipe(map(toProductPage));
  }

  /** One product as it is for sale now; 404 when it is not, even if the ADMIN still sees it. */
  readFromCatalog(id: string): Observable<Product> {
    return this.http.get<CatalogProductResponse>(`${this.catalogUrl}/${id}`).pipe(map(toProduct));
  }

  /**
   * The management view, with the cost price and the inactive products (ADMIN only).
   *
   * @param page zero-based, as the API expects
   */
  read(size: number, page: number): Observable<Page<Product>> {
    return this.http.get<Page<ProductResponse>>(this.adminUrl, { params: { size, page } }).pipe(map(toProductPage));
  }

  /**
   * How many products have the status, from one page of one item: the API counts them for the
   * pagination, so no dashboard endpoint is needed (ADMIN only).
   */
  count(status: ProductStatus): Observable<number> {
    return this.http
      .get<Page<ProductResponse>>(this.adminUrl, { params: { size: 1, page: 0, status } })
      .pipe(map(page => page.totalElements));
  }

  update(product: Product): Observable<Product> {
    return this.http
      .put<ProductResponse>(`${this.adminUrl}/${product.id}`, toProductRequest(product))
      .pipe(map(toProduct));
  }

  /** Management view, for the ADMIN edit screen. */
  readById(id: string): Observable<Product> {
    return this.http.get<ProductResponse>(`${this.adminUrl}/${id}`).pipe(map(toProduct));
  }

  /** Takes the product out of the catalog; it is never deleted. Calling it twice changes nothing. */
  deactivate(id: string): Observable<Product> {
    return this.http.post<ProductResponse>(`${this.adminUrl}/${id}/deactivate`, null).pipe(map(toProduct));
  }

  /** Puts an inactive product back in the catalog. Calling it twice changes nothing. */
  activate(id: string): Observable<Product> {
    return this.http.post<ProductResponse>(`${this.adminUrl}/${id}/activate`, null).pipe(map(toProduct));
  }
}

function toProductPage(page: Page<CatalogProductResponse | ProductResponse>): Page<Product> {
  return { ...page, content: page.content.map(toProduct) };
}
