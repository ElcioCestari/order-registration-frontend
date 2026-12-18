import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Subject } from 'rxjs';
import { OrderService } from '../../../core/api/order.service';
import { LOCALE_PROVIDERS } from '../../../core/locale';
import { Order, OrderStatus } from '../../../core/model/order';
import { RouterTestingModule } from '@angular/router/testing';
import { SharedModule } from '../../../shared/shared.module';
import { OrderComponent } from './order.component';

const order = (status: OrderStatus): Order => ({
  id: 'o1',
  status,
  items: [{ productId: 'p1', productName: 'Mouse', unitPrice: 49.9, quantity: 2, subtotal: 99.8 }],
  total: 99.8,
  createdAt: '2026-12-14T15:00:00Z'
});

describe('OrderComponent', () => {
  let answer: Subject<Order>;
  let orders: jasmine.SpyObj<OrderService>;
  let fixture: ComponentFixture<OrderComponent>;

  const page = () => fixture.nativeElement as HTMLElement;
  const text = (selector: string) => page().querySelector(selector)?.textContent?.trim().replace(/\s+/g, ' ');

  function show(status: OrderStatus): void {
    answer.next(order(status));
    fixture.detectChanges();
  }

  beforeEach(() => {
    orders = jasmine.createSpyObj<OrderService>('OrderService', ['read']);
    orders.read.and.callFake(() => (answer = new Subject<Order>()));
    TestBed.configureTestingModule({
      imports: [SharedModule, RouterTestingModule],
      declarations: [OrderComponent],
      providers: [
        ...LOCALE_PROVIDERS,
        { provide: OrderService, useValue: orders },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'o1' }) } } }
      ]
    });
    fixture = TestBed.createComponent(OrderComponent);
    fixture.detectChanges();
  });

  it('shows the order as the API has it', () => {
    expect(orders.read).toHaveBeenCalledOnceWith('o1');
    expect(page().querySelector('app-loading')).not.toBeNull();
    show('PENDING_PAYMENT');

    expect(text('.name')).toBe('Mouse');
    expect(text('.units')).toBe('2 × R$ 49,90');
    expect(text('.amount')).toBe('R$ 99,80');
    expect(text('app-status-badge')).toContain('Aguardando pagamento');
    expect(text('.notice')).toContain('à espera do pagamento');
  });

  it('offers to pay only while the order waits for it', () => {
    show('PENDING_PAYMENT');
    expect(page().querySelector('.pay a')?.getAttribute('href')).toBe('/orders/o1/payment');
    expect(text('.pay a')).toBe('Pagar agora');

    show('CONFIRMED');
    expect(page().querySelector('.pay')).toBeNull();
  });

  it('only says the products wait for the payment while they do', () => {
    show('CONFIRMED');

    expect(page().querySelector('.notice')).toBeNull();
  });

  it('says when the order is not theirs, and loads again', () => {
    answer.error({ status: 404 });
    fixture.detectChanges();
    expect(text('app-error-state .message')).toBe('Não encontramos este pedido entre os seus.');

    (page().querySelector('app-error-state button') as HTMLButtonElement).click();
    show('CONFIRMED');
    expect(text('.name')).toBe('Mouse');
  });

  it('gives up the request when the page is left', () => {
    fixture.destroy();

    expect(answer.observed).toBeFalse();
  });
});
