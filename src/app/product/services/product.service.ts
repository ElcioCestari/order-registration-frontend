import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Page } from '../../core/model/page';
import { Product, ProductStatus } from '../../core/model/product';
import { CatalogProductResponse, ProductResponse, toProduct, toProductRequest } from '../api/product-api';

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

  save(product: Product): Observable<Product> {
    return this.http.post<ProductResponse>(this.adminUrl, toProductRequest(product)).pipe(map(toProduct));
  }

  /**
   * @param page zero-based, as the API expects
   * @param admin true reads the management view (with the cost price); only an ADMIN may call it
   */
  read(size: number, page: number, admin: boolean): Observable<Page<Product>> {
    return this.http
      .get<Page<CatalogProductResponse | ProductResponse>>(admin ? this.adminUrl : this.catalogUrl, {
        params: { size, page }
      })
      .pipe(map(result => ({ ...result, content: result.content.map(toProduct) })));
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
