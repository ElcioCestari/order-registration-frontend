import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, map, Observable, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { toApiError } from '../http/api-error';
import { Order, OrderStatus } from '../model/order';
import { Page } from '../model/page';
import { Payment } from '../model/payment';
import { OrderResponse, toOrder } from './order-api';
import { PaymentResponse, toPayment } from './payment-api';

export interface OrderFilter {
  status?: OrderStatus;
  customerId?: string;
}

/** Every customer's orders and payments, to read: the API lets an ADMIN look at them, never change them. */
@Injectable({
  providedIn: 'root'
})
export class AdminOrderService {
  private readonly url = `${environment.apiUrl}/admin/orders`;
  private readonly paymentsUrl = `${environment.apiUrl}/admin/payments`;

  constructor(private readonly http: HttpClient) {}

  /**
   * The newest first (the API sorts them).
   *
   * @param page zero-based, as the API expects
   */
  readPage(page: number, size: number, { status, customerId }: OrderFilter = {}): Observable<Page<Order>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (status) {
      params = params.set('status', status);
    }
    if (customerId) {
      params = params.set('customerId', customerId);
    }
    return this.http
      .get<Page<OrderResponse>>(this.url, { params })
      .pipe(map(response => ({ ...response, content: response.content.map(toOrder) })));
  }

  /**
   * How many orders have the status, from one page of one item: the API counts them for the pagination, so
   * no dashboard endpoint is needed.
   */
  count(status: OrderStatus): Observable<number> {
    return this.readPage(0, 1, { status }).pipe(map(page => page.totalElements));
  }

  read(id: string): Observable<Order> {
    return this.http.get<OrderResponse>(`${this.url}/${id}`).pipe(map(toOrder));
  }

  /** The payment of an order; undefined while there is none (the API answers 404). */
  readPayment(orderId: string): Observable<Payment | undefined> {
    return this.http.get<PaymentResponse>(`${this.paymentsUrl}/${orderId}`).pipe(
      map(toPayment),
      catchError(error => (toApiError(error).status === 404 ? of(undefined) : throwError(() => error)))
    );
  }
}
