import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { Order } from '../model/order';
import { Page } from '../model/page';
import { Role } from '../model/role';
import { AuthService } from '../services/auth.service';
import { mayHaveBeenPlaced, OrderResponse, outOfStockProduct } from './order-api';
import { OrderService } from './order.service';
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';

const URL = `${environment.apiUrl}/orders`;
const ana = { username: 'ana', authorities: [Role.CUSTOMER], authHeader: 'x' };
const line = { productId: 'p1', name: 'Mouse', unitPrice: 50, quantity: 2 };

const response: OrderResponse = {
  id: 'o1',
  customerId: 'c1',
  status: 'PENDING_PAYMENT',
  items: [{ productId: 'p1', productName: 'Mouse', unitPrice: '49.90', quantity: 2, subtotal: '99.80' }],
  total: '99.80',
  createdAt: '2026-12-14T15:00:00Z'
};

const OUT_OF_STOCK = 'Product p1 does not have enough stock';
const STILL_RUNNING = 'A request with Idempotency-Key k1 is still being processed; try again';

describe('OrderService', () => {
  let http: HttpTestingController;
  let service: OrderService;
  let placed: Order | undefined;
  let error: unknown;
  let completed: boolean;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [],
      providers: [provideHttpClient(withXhr(), withInterceptorsFromDi()), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(OrderService);
    TestBed.inject(AuthService).start(ana);
    placed = error = undefined;
    completed = false;
  });
  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  function place(): void {
    service
      .place([line], 'k1')
      .subscribe({ next: order => (placed = order), error: err => (error = err), complete: () => (completed = true) });
  }

  /** The one request waiting for an answer; every attempt must carry the same key. */
  function attempt(): TestRequest {
    const request = http.expectOne(URL);
    expect(request.request.headers.get('Idempotency-Key')).toBe('k1');
    return request;
  }

  const fail = (status: number, message = '') => attempt().flush({ message }, { status, statusText: 'x' });
  const disconnect = () => attempt().error(new ErrorEvent('error'));

  it('sends only the products and the quantities, and reads the amounts as numbers', () => {
    place();
    const request = attempt();
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ items: [{ productId: 'p1', quantity: 2 }] });
    request.flush(response);

    expect(placed).toEqual({
      id: 'o1',
      customerId: 'c1',
      status: 'PENDING_PAYMENT',
      items: [{ productId: 'p1', productName: 'Mouse', unitPrice: 49.9, quantity: 2, subtotal: 99.8 }],
      total: 99.8,
      createdAt: '2026-12-14T15:00:00Z'
    });
  });

  it('asks again with the same key when no answer comes in time', fakeAsync(() => {
    place();
    const lost = attempt();
    tick(15_000);
    expect(lost.cancelled).toBeTrue();
    tick(1_000);
    attempt().flush(response);

    expect(placed?.id).toBe('o1');
  }));

  it('gives up after three new attempts, with an error that leaves the order in doubt', fakeAsync(() => {
    place();
    disconnect();
    tick(1_000);
    fail(503);
    tick(2_000);
    disconnect();
    tick(4_000);
    expect(error).toBeUndefined();
    fail(500);

    expect(mayHaveBeenPlaced(error)).toBeTrue();
  }));

  it('waits more than a minute for a request with the same key that is still running', fakeAsync(() => {
    place();
    for (const wait of [1, 2, 4, 8, 15, 15, 20]) {
      fail(409, STILL_RUNNING);
      tick(wait * 1_000);
    }
    attempt().flush(response);

    expect(placed?.id).toBe('o1');
  }));

  [
    { what: 'lack of stock', status: 409, message: OUT_OF_STOCK },
    { what: 'a product that left the catalog', status: 400, message: 'Product p1 not found or inactive' },
    { what: 'a key used for other items', status: 422, message: '' }
  ].forEach(({ what, status, message }) => {
    it(`does not insist on ${what}: no order was placed`, fakeAsync(() => {
      place();
      fail(status, message);
      tick(60_000);

      expect(mayHaveBeenPlaced(error)).toBeFalse();
    }));
  });

  it('never goes on as someone else', fakeAsync(() => {
    place();
    disconnect();
    TestBed.inject(AuthService).start({ ...ana, username: 'bia' });
    tick(60_000);

    expect(completed).toBeTrue();
    expect(placed).toBeUndefined();
  }));

  it('goes on when the same user’s session is renewed', fakeAsync(() => {
    place();
    disconnect();
    TestBed.inject(AuthService).start({ ...ana, authHeader: 'new password' });
    tick(1_000);
    attempt().flush(response);

    expect(placed?.id).toBe('o1');
  }));

  it('tells which product lacked stock, and takes any other 409 for an order in doubt', () => {
    const conflict = (message?: string) => ({ status: 409, error: { message } });

    expect(outOfStockProduct(conflict(OUT_OF_STOCK))).toBe('p1');
    [STILL_RUNNING, 'reworded', undefined].forEach(message => {
      expect(outOfStockProduct(conflict(message))).toBeUndefined();
      expect(mayHaveBeenPlaced(conflict(message))).toBeTrue();
    });
  });

  it('reads an order', () => {
    service.read('o1').subscribe(order => (placed = order));
    http.expectOne(`${URL}/o1`).flush(response);

    expect(placed?.total).toBe(99.8);
  });

  it('reads a page of orders, from the first page as zero, with the amounts as numbers', () => {
    let result: Page<Order> | undefined;
    service.readPage(2, 10).subscribe(page => (result = page));
    const request = http.expectOne(r => r.url === URL);
    expect(request.request.urlWithParams).toContain('page=2');
    expect(request.request.urlWithParams).toContain('size=10');
    request.flush({ content: [response], totalElements: 21, totalPages: 3, number: 2, size: 10 });

    expect(result?.totalElements).toBe(21);
    expect(result?.content[0].total).toBe(99.8);
  });
});
