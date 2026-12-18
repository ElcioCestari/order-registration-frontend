import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, map, Observable, of, throwError, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import { toApiError } from '../http/api-error';
import { Payment, PaymentMethod } from '../model/payment';
import { PaymentRequest, PaymentResponse, toPayment } from './payment-api';

/** Without a limit, a lost connection could keep the customer in front of "Pagando…" for minutes. */
const ANSWER_TIMEOUT = 20_000;

/** The customer's side of payments. */
@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private readonly url = `${environment.apiUrl}/payments`;

  constructor(private readonly http: HttpClient) {}

  /**
   * Pays an own order. Never tried again by itself: when this fails without an answer, the payment may have
   * been made, and only reading it (read) tells.
   */
  pay(orderId: string, method: PaymentMethod): Observable<Payment> {
    const request: PaymentRequest = { orderId, method };
    return this.http.post<PaymentResponse>(this.url, request).pipe(timeout(ANSWER_TIMEOUT), map(toPayment));
  }

  /** The payment of one of the customer's orders; undefined while there is none (the API answers 404). */
  read(orderId: string): Observable<Payment | undefined> {
    return this.http.get<PaymentResponse>(`${this.url}/${orderId}`).pipe(
      map(toPayment),
      catchError(error => (toApiError(error).status === 404 ? of(undefined) : throwError(() => error)))
    );
  }
}
