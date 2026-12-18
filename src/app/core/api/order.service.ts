import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { filter, map, Observable, retry, takeUntil, throwError, timeout, timer } from 'rxjs';
import { environment } from '../../../environments/environment';
import { toApiError } from '../http/api-error';
import { Order } from '../model/order';
import { Page } from '../model/page';
import { AuthService } from '../services/auth.service';
import { mayHaveBeenPlaced, OrderResponse, toOrder, toOrderRequest } from './order-api';

/** How long to wait for an answer: without a limit, a lost connection could keep the customer waiting for minutes. */
const ANSWER_TIMEOUT = 15_000;
/** Waits before each new attempt, when the API did not answer or failed. */
const FAILURE_WAITS = [1_000, 2_000, 4_000];
/**
 * When a request with the same key is still running. If that one stopped half way, the API lets another take
 * over after a minute (OrderService.STALE_AFTER), so these add up to a little more than that.
 */
const RUNNING_WAITS = [1_000, 2_000, 4_000, 8_000, 15_000, 15_000, 20_000];

/** The customer's side of orders. */
@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private readonly url = `${environment.apiUrl}/orders`;

  constructor(private readonly http: HttpClient, private readonly auth: AuthService) {}

  /**
   * Places an order. While it is not known whether the order was placed, it asks again with the same key, which
   * is safe: the API answers the order the key created, if there is one. An error that comes out of here may
   * still leave that open (see mayHaveBeenPlaced), and then another call must use the same key too.
   *
   * Completes without an order if the user signs out or changes meanwhile: the interceptor would send the next
   * attempt as whoever is signed in then.
   */
  place(lines: readonly { productId: string; quantity: number }[], key: string): Observable<Order> {
    const username = this.auth.session?.username;
    return this.http
      .post<OrderResponse>(this.url, toOrderRequest(lines), { headers: { 'Idempotency-Key': key } })
      .pipe(
        timeout(ANSWER_TIMEOUT),
        retry({ delay: waitToRetry }),
        map(toOrder),
        takeUntil(this.auth.current$.pipe(filter(session => session?.username !== username)))
      );
  }

  /**
   * The customer's own orders, the newest first (the API sorts them).
   *
   * @param page zero-based, as the API expects
   */
  readPage(page: number, size: number): Observable<Page<Order>> {
    return this.http
      .get<Page<OrderResponse>>(this.url, { params: { page, size } })
      .pipe(map(response => ({ ...response, content: response.content.map(toOrder) })));
  }

  /** One of the customer's own orders; 404 for anyone else's. */
  read(id: string): Observable<Order> {
    return this.http.get<OrderResponse>(`${this.url}/${id}`).pipe(map(toOrder));
  }
}

/** @param attempt how many have failed so far, from 1 */
function waitToRetry(error: unknown, attempt: number): Observable<unknown> {
  const waits = toApiError(error).status === 409 ? RUNNING_WAITS : FAILURE_WAITS;
  return mayHaveBeenPlaced(error) && attempt <= waits.length ? timer(waits[attempt - 1]) : throwError(() => error);
}
