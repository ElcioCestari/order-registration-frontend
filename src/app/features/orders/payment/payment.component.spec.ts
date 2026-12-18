import { fakeAsync, ComponentFixture, TestBed, tick, discardPeriodicTasks } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, Subject, throwError } from 'rxjs';
import { OrderService } from '../../../core/api/order.service';
import { PaymentService } from '../../../core/api/payment.service';
import { LOCALE_PROVIDERS } from '../../../core/locale';
import { Order, OrderStatus } from '../../../core/model/order';
import { Payment, PaymentStatus } from '../../../core/model/payment';
import { SharedModule } from '../../../shared/shared.module';
import { PaymentComponent } from './payment.component';

const order = (status: OrderStatus): Order => ({
  id: 'o1234567890',
  status,
  items: [{ productId: 'p1', productName: 'Mouse', unitPrice: 49.9, quantity: 2, subtotal: 99.8 }],
  total: 99.8,
  createdAt: '2026-12-14T15:00:00Z'
});

const payment = (status: PaymentStatus): Payment => ({
  orderId: 'o1234567890',
  method: 'PIX',
  amount: 99.8,
  status,
  createdAt: '2026-12-14T15:01:00Z'
});

describe('PaymentComponent', () => {
  let orders: jasmine.SpyObj<OrderService>;
  let payments: jasmine.SpyObj<PaymentService>;
  let navigate: jasmine.Spy;
  let fixture: ComponentFixture<PaymentComponent>;
  /** What the API has now: the screen reads it, and a test changes it to say what happened meanwhile. */
  let current: { order: Order; payment?: Payment };

  const page = () => fixture.nativeElement as HTMLElement;
  const text = (selector: string) => page().querySelector(selector)?.textContent?.trim().replace(/\s+/g, ' ');
  const payButton = () => page().querySelector('button[mat-flat-button]') as HTMLButtonElement;

  function open(): void {
    fixture = TestBed.createComponent(PaymentComponent);
    fixture.detectChanges();
  }

  function choose(label: string): void {
    const radios = Array.from(page().querySelectorAll('mat-radio-button'));
    (radios.find(radio => radio.textContent?.includes(label))?.querySelector('input') as HTMLInputElement).click();
    fixture.detectChanges();
  }

  beforeEach(() => {
    current = { order: order('PENDING_PAYMENT') };
    orders = jasmine.createSpyObj<OrderService>('OrderService', ['read']);
    orders.read.and.callFake(() => of(current.order));
    payments = jasmine.createSpyObj<PaymentService>('PaymentService', ['pay', 'read']);
    payments.read.and.callFake(() => of(current.payment));
    TestBed.configureTestingModule({
      imports: [SharedModule, NoopAnimationsModule, RouterTestingModule],
      declarations: [PaymentComponent],
      providers: [
        ...LOCALE_PROVIDERS,
        { provide: OrderService, useValue: orders },
        { provide: PaymentService, useValue: payments },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'o1234567890' }) } } }
      ]
    });
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
  });

  describe('choosing how to pay', () => {
    beforeEach(() => open());

    it("shows the order's items and total, not the cart's, and nothing asks for a card", () => {
      expect(text('.name')).toContain('Mouse');
      expect(text('.amount')).toBe('R$ 99,80');
      expect(text('.simulated')).toContain('nenhum dado de cartão');
      expect(page().querySelector('input[type=text], input[type=number]')).toBeNull();
    });

    it('needs a method before it pays', () => {
      expect(payButton().disabled).toBeTrue();
      choose('Pix');
      expect(payButton().disabled).toBeFalse();
    });

    it('sends the order and the method only, once, however many times it is clicked', () => {
      const answer = new Subject<Payment>();
      payments.pay.and.returnValue(answer);
      choose('Cartão de crédito');

      payButton().click();
      fixture.detectChanges();
      payButton().click();

      expect(payments.pay).toHaveBeenCalledOnceWith('o1234567890', 'CREDIT_CARD');
      expect(payButton().disabled).toBeTrue();
      expect(text('button[mat-flat-button]')).toBe('Pagando…');
    });

    it('confirms the order when the payment is approved', () => {
      payments.pay.and.callFake(() => {
        current = { order: order('CONFIRMED'), payment: payment('APPROVED') };
        return of(payment('APPROVED'));
      });
      choose('Pix');

      payButton().click();
      fixture.detectChanges();

      expect(text('.success h2')).toBe('Pedido confirmado');
      expect(page().querySelector('.simulated')).toBeNull();
    });

    it('says the payment was refused, and that the stock is back', () => {
      payments.pay.and.callFake(() => {
        current = { order: order('PAYMENT_FAILED'), payment: payment('REJECTED') };
        return of(payment('REJECTED'));
      });
      choose('Pix');

      payButton().click();
      fixture.detectChanges();

      expect(text('.error h2')).toBe('Pagamento recusado');
      expect(text('.error p')).toContain('voltaram ao estoque');
    });

    it('shows the real state on a 409, instead of just an error', () => {
      payments.pay.and.callFake(() => {
        // the reconciliation expired the order a moment before
        current = { order: order('EXPIRED'), payment: payment('EXPIRED') };
        return throwError(() => ({ status: 409 }));
      });
      choose('Pix');

      payButton().click();
      fixture.detectChanges();

      expect(text('.notice, .info')).toContain('já não aguardava um pagamento');
      expect(text('.neutral h2')).toBe('O prazo para pagar acabou');
    });

    it('says the order is not theirs on a 404', () => {
      payments.pay.and.returnValue(throwError(() => ({ status: 404 })));
      choose('Pix');

      payButton().click();
      fixture.detectChanges();

      expect(text('app-error-state .message')).toBe('Não encontramos este pedido entre os seus.');
    });

    it('does not send again after an answer that did not come while a payment exists: it follows it', () => {
      payments.pay.and.callFake(() => {
        current = { order: order('PENDING_PAYMENT'), payment: payment('PROCESSING') };
        return throwError(() => ({ status: 0 }));
      });
      choose('Pix');

      payButton().click();
      fixture.detectChanges();

      expect(payments.pay).toHaveBeenCalledTimes(1);
      expect(text('.info h2')).toBe('Estamos confirmando o seu pagamento');
    });

    it('lets the customer try again after an answer that did not come, when no payment was recorded', () => {
      payments.pay.and.returnValue(throwError(() => ({ status: 503 })));
      choose('Pix');

      payButton().click();
      fixture.detectChanges();

      expect(text('[role=alert]')).toContain('nenhum foi registrado');
      expect(payButton().disabled).toBeFalse();
    });

    it('says a refusal of the request, with the reason, and keeps the form', () => {
      payments.pay.and.returnValue(throwError(() => ({ status: 400 })));
      choose('Pix');

      payButton().click();
      fixture.detectChanges();

      expect(text('[role=alert]')).toContain('O pagamento não foi feito');
      expect(payButton()).not.toBeNull();
    });
  });

  describe('opening the page', () => {
    it('goes to the order when there is nothing to pay', () => {
      current = { order: order('CONFIRMED'), payment: payment('APPROVED') };

      open();

      expect(navigate).toHaveBeenCalledOnceWith(['/orders', 'o1234567890'], { replaceUrl: true });
    });

    it('says when the order is not theirs, and loads again', () => {
      orders.read.and.returnValue(throwError(() => ({ status: 404 })));
      open();
      expect(text('app-error-state .message')).toBe('Não encontramos este pedido entre os seus.');

      orders.read.and.callFake(() => of(current.order));
      (page().querySelector('app-error-state button') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(text('.name')).toContain('Mouse');
    });

    it('follows a payment that is already there, and shows the order when it is decided', fakeAsync(() => {
      current = { order: order('PENDING_PAYMENT'), payment: payment('PROCESSING') };
      open();
      expect(text('.info h2')).toBe('Estamos confirmando o seu pagamento');
      expect(page().querySelector('button[mat-flat-button]')).toBeNull();

      current = { order: order('CONFIRMED'), payment: payment('APPROVED') };
      tick(2_000);
      fixture.detectChanges();

      expect(text('.success h2')).toBe('Pedido confirmado');
      tick(60_000);
    }));

    it('puts the order first: a payment answered and an order not yet updated is "finalizing"', fakeAsync(() => {
      current = { order: order('PENDING_PAYMENT'), payment: payment('APPROVED') };

      open();

      expect(text('.info h2')).toBe('Finalizando o seu pedido…');
      expect(page().querySelector('.success')).toBeNull();
      fixture.destroy();
    }));

    it('stops following when the page is left', fakeAsync(() => {
      current = { order: order('PENDING_PAYMENT'), payment: payment('PROCESSING') };
      open();
      const reads = orders.read.calls.count();

      fixture.destroy();
      tick(60_000);

      expect(orders.read.calls.count()).toBe(reads);
    }));

    it('stops asking after a while and offers to update', fakeAsync(() => {
      current = { order: order('PENDING_PAYMENT'), payment: payment('PROCESSING') };
      open();

      tick(8 * 60_000);
      fixture.detectChanges();

      expect(page().textContent).toContain('Ainda sem resposta');
      const reads = orders.read.calls.count();
      tick(60_000);
      expect(orders.read.calls.count()).toBe(reads);

      current = { order: order('CONFIRMED'), payment: payment('APPROVED') };
      (
        Array.from(page().querySelectorAll('button')).find(b => b.textContent?.includes('Atualizar')) as HTMLElement
      ).click();
      fixture.detectChanges();

      expect(text('.success h2')).toBe('Pedido confirmado');
      discardPeriodicTasks();
    }));
  });
});
