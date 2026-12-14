import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Inventory } from '../../../core/model/inventory';

/** Stock lives apart from the product (/admin/inventory, ADMIN only). A product never stocked answers 0. */
@Injectable({
  providedIn: 'root'
})
export class InventoryService {
  private baseUrl = `${environment.apiUrl}/admin/inventory`;
  constructor(private readonly http: HttpClient) {}

  /** One request for a whole page of products: one entry per id, in the same order. */
  findByProductIds(productIds: string[]): Observable<Inventory[]> {
    return this.http.get<Inventory[]>(this.baseUrl, { params: { productIds: productIds.join(',') } });
  }

  /** The stock of one product as it is now; a product never stocked answers 0. */
  findByProductId(productId: string): Observable<Inventory> {
    return this.http.get<Inventory>(`${this.baseUrl}/${productId}`);
  }

  /** Sets the units on the shelf; the API answers 409 when that is below what is reserved for orders. */
  setPhysical(productId: string, physical: number): Observable<Inventory> {
    return this.http.patch<Inventory>(`${this.baseUrl}/${productId}`, { physical });
  }
}
