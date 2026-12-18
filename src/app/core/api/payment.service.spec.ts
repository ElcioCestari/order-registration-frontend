import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { Payment } from '../model/payment';
import { mayHaveBeenPaid, PaymentResponse } from './payment-api';
import { PaymentService } from './payment.service';
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';

const URL = `${environment.apiUrl}/payments`;

const response: PaymentResponse = {
  orderId: 'o1',
  method: 'PIX',
  amount: '99.80',
  status: 'APPROVED',
  createdAt: '2026-12-14T15:01:00Z'
};

describe('PaymentService', () => {
  let http: HttpTestingController;
  let service: PaymentService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [],
      providers: [provideHttpClient(withXhr(), withInterceptorsFromDi()), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(PaymentService);
  });
  afterEach(() => http.verify());

  it('pays with the order and the method, and nothing else', () => {
    let paid: Payment | undefined;
    service.pay('o1', 'PIX').subscribe(payment => (paid = payment));

    const request = http.expectOne(URL);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ orderId: 'o1', method: 'PIX' });
    request.flush(response, { status: 201, statusText: 'Created' });

    expect(paid).toEqual({
      orderId: 'o1',
      method: 'PIX',
      amount: 99.8,
      status: 'APPROVED',
      createdAt: '2026-12-14T15:01:00Z'
    });
  });

  it('does not wait for ever, and does not ask again by itself', fakeAsync(() => {
    let error: unknown;
    service.pay('o1', 'PIX').subscribe({ error: err => (error = err) });
    http.expectOne(URL);

    tick(20_000);

    expect(error).toBeDefined();
    expect(mayHaveBeenPaid(error)).toBeTrue();
    http.verify();
  }));

  it('reads the payment of an order', () => {
    let read: Payment | undefined;
    service.read('o1').subscribe(payment => (read = payment));

    http.expectOne(`${URL}/o1`).flush({ ...response, status: 'PROCESSING' });

    expect(read?.status).toBe('PROCESSING');
  });

  it('answers nothing, not an error, when the order has no payment yet', () => {
    let called = false;
    let read: Payment | undefined = { ...({} as Payment) };
    service.read('o1').subscribe(payment => {
      called = true;
      read = payment;
    });

    http.expectOne(`${URL}/o1`).flush({ message: 'x' }, { status: 404, statusText: 'Not Found' });

    expect(called).toBeTrue();
    expect(read).toBeUndefined();
  });

  it('keeps the other errors as errors', () => {
    let status: number | undefined;
    service.read('o1').subscribe({ error: err => (status = err.status) });

    http.expectOne(`${URL}/o1`).flush({}, { status: 500, statusText: 'x' });

    expect(status).toBe(500);
  });

  it('takes an expired payment, which has no method', () => {
    let read: Payment | undefined;
    service.read('o1').subscribe(payment => (read = payment));

    http.expectOne(`${URL}/o1`).flush({ ...response, method: null, status: 'EXPIRED' });

    expect(read?.method).toBeUndefined();
  });
});

describe('mayHaveBeenPaid', () => {
  it('is true when there was no answer or the server failed, false when it refused', () => {
    expect(mayHaveBeenPaid({ status: 0 })).toBeTrue();
    expect(mayHaveBeenPaid(new Error('timeout'))).toBeTrue();
    expect(mayHaveBeenPaid({ status: 502 })).toBeTrue();
    expect(mayHaveBeenPaid({ status: 409 })).toBeFalse();
    expect(mayHaveBeenPaid({ status: 400 })).toBeFalse();
  });
});
