import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { AdminOrderService } from './admin-order.service';
import { OrderResponse } from './order-api';
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';

const URL = `${environment.apiUrl}/admin/orders`;
const response: OrderResponse = {
  id: 'o1',
  customerId: 'c1',
  status: 'CONFIRMED',
  items: [{ productId: 'p1', productName: 'Mouse', unitPrice: '49.90', quantity: 2, subtotal: '99.80' }],
  total: '99.80',
  createdAt: '2026-12-14T15:00:00Z'
};

describe('AdminOrderService', () => {
  let service: AdminOrderService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [],
      providers: [provideHttpClient(withXhr(), withInterceptorsFromDi()), provideHttpClientTesting()]
    });
    service = TestBed.inject(AdminOrderService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('asks for the status and the customer only when they are chosen', () => {
    service.readPage(0, 10).subscribe();
    const all = http.expectOne(r => r.url === URL);
    expect(all.request.urlWithParams).toBe(`${URL}?page=0&size=10`);
    all.flush({ content: [] });

    service.readPage(1, 10, { status: 'EXPIRED', customerId: 'c1' }).subscribe();
    const some = http.expectOne(r => r.url === URL);
    expect(some.request.urlWithParams).toContain('status=EXPIRED');
    expect(some.request.urlWithParams).toContain('customerId=c1');
    some.flush({ content: [] });
  });

  it('reads the amounts as numbers and keeps who placed the order', () => {
    let customer: string | undefined;
    let total: number | undefined;
    service
      .readPage(0, 10)
      .subscribe(page => ([customer, total] = [page.content[0].customerId, page.content[0].total]));
    http.expectOne(r => r.url === URL).flush({ content: [response] });

    expect([customer, total]).toEqual(['c1', 99.8]);
  });

  it('counts the orders of a status from the total of a page of one', () => {
    let count: number | undefined;
    service.count('CONFIRMED').subscribe(value => (count = value));
    const request = http.expectOne(r => r.url === URL);
    expect(request.request.urlWithParams).toContain('status=CONFIRMED');
    expect(request.request.urlWithParams).toContain('size=1');
    request.flush({ content: [response], totalElements: 42 });

    expect(count).toBe(42);
  });

  it('reads one order', () => {
    let id: string | undefined;
    service.read('o1').subscribe(order => (id = order.id));
    http.expectOne(`${URL}/o1`).flush(response);

    expect(id).toBe('o1');
  });

  it('reads the payment, and takes a 404 for no payment', () => {
    let payment: unknown = 'not answered';
    service.readPayment('o1').subscribe(value => (payment = value));
    http.expectOne(`${environment.apiUrl}/admin/payments/o1`).flush({}, { status: 404, statusText: 'Not Found' });

    expect(payment).toBeUndefined();
  });

  it('does not take another error for no payment', () => {
    let failed: unknown;
    service.readPayment('o1').subscribe({ error: error => (failed = error) });
    http.expectOne(`${environment.apiUrl}/admin/payments/o1`).flush({}, { status: 500, statusText: 'Error' });

    expect(failed).toBeTruthy();
  });
});
