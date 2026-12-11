import { Injectable } from '@angular/core';
import { Product, ProductStatus } from '../../core/model/product';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Page } from '../../core/model/page';

/**
 * The API serves products in two views: /products, the read-only catalog every profile sees (no cost price),
 * and /admin/products, the ADMIN management view (with the cost price) that also takes every write.
 */
@Injectable({
  providedIn: 'root'
})
export class ProductService {
  private catalogUrl = `${environment.apiUrl}/products`;
  private adminUrl = `${environment.apiUrl}/admin/products`;
  constructor(private readonly http: HttpClient) {}

  save(product: Product): Observable<Product> {
    return this.http.post<Product>(this.adminUrl, product);
  }

  /**
   * @param page zero-based, as the API expects
   * @param admin true reads the management view (with the cost price); only an ADMIN may call it
   */
  read(size: number, page: number, admin: boolean): Observable<Page<Product>> {
    return this.http.get<Page<Product>>(admin ? this.adminUrl : this.catalogUrl, { params: { size, page } });
  }

  /**
   * How many products have the status, from one page of one item: the API counts them for the
   * pagination, so no dashboard endpoint is needed (ADMIN only).
   */
  count(status: ProductStatus): Observable<number> {
    return this.http
      .get<Page<Product>>(this.adminUrl, { params: { size: 1, page: 0, status } })
      .pipe(map(page => page.totalElements));
  }

  update(product: Product): Observable<Product> {
    return this.http.put<Product>(`${this.adminUrl}/${product.id}`, product);
  }

  /** Management view, for the ADMIN edit screen. */
  readById(id: string): Observable<Product> {
    return this.http.get<Product>(`${this.adminUrl}/${id}`);
  }

  /** Takes the product out of the catalog; it is never deleted. Calling it twice changes nothing. */
  deactivate(id: string): Observable<Product> {
    return this.http.post<Product>(`${this.adminUrl}/${id}/deactivate`, null);
  }

  /** Puts an inactive product back in the catalog. Calling it twice changes nothing. */
  activate(id: string): Observable<Product> {
    return this.http.post<Product>(`${this.adminUrl}/${id}/activate`, null);
  }
}
