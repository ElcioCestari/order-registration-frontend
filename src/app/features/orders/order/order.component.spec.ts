import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { PaymentService } from '../../../core/api/payment.service';
import { ProductService } from '../../../core/api/product.service';
import { CartStore } from '../../../core/cart/cart.store';
import { Payment } from '../../../core/model/payment';
import { Category } from '../../../core/model/category';
import { Product } from '../../../core/model/product';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { Router } from '@angular/router';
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
  let payments: jasmine.SpyObj<PaymentService>;
  let products: jasmine.SpyObj<ProductService>;
  let cart: jasmine.SpyObj<CartStore>;
  let router: Router;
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
    payments = jasmine.createSpyObj<PaymentService>('PaymentService', ['read']);
    payments.read.and.returnValue(of(undefined));
    products = jasmine.createSpyObj<ProductService>('ProductService', ['readFromCatalog']);
    cart = jasmine.createSpyObj<CartStore>('CartStore', ['add']);
    cart.add.and.returnValue('added');
    TestBed.configureTestingModule({
      imports: [SharedModule, RouterTestingModule],
      declarations: [OrderComponent],
      providers: [
        ...LOCALE_PROVIDERS,
        { provide: OrderService, useValue: orders },
        { provide: PaymentService, useValue: payments },
        { provide: ProductService, useValue: products },
        { provide: CartStore, useValue: cart },
        { provide: SnackbarService, useValue: jasmine.createSpyObj<SnackbarService>('SnackbarService', ['showError']) },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'o1' }) } } }
      ]
    });
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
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

  it('shows the timeline up to where the order is', () => {
    show('PENDING_PAYMENT');
    expect(page().querySelectorAll('.step').length).toBe(3);
    expect(text('.step.is-current')).toContain('Aguardando pagamento');
    expect(text('.step.is-upcoming')).toBe('Confirmado');

    show('PAYMENT_FAILED');
    expect(page().querySelector('.is-current')).toBeNull();
    expect(text('.step.tone-error')).toBe('Pagamento recusado');
  });

  describe('payment', () => {
    const payment = (status: Payment['status']): Payment => ({
      orderId: 'o1',
      method: 'PIX',
      amount: 99.8,
      status,
      createdAt: '2026-12-14T15:01:00Z'
    });

    it('says there is none when the API has none', () => {
      show('PENDING_PAYMENT');

      expect(payments.read).toHaveBeenCalledOnceWith('o1');
      expect(text('.payment .detail')).toBe('Nenhum pagamento registrado');
    });

    it('shows how and how much was paid', () => {
      payments.read.and.returnValue(of(payment('APPROVED')));
      show('CONFIRMED');

      expect(text('.payment dl')).toContain('Aprovado');
      expect(text('.payment dl')).toContain('Pix');
      expect(text('.payment dl')).toContain('R$ 99,80');
    });

    it('keeps the order on screen when only the payment fails', () => {
      payments.read.and.returnValue(throwError(() => ({ status: 500 })));
      show('CONFIRMED');

      expect(text('.name')).toBe('Mouse');
      expect(text('.payment .detail')).toContain('Não foi possível carregar o pagamento');
    });

    it('says the order is being finished when the payment is ahead of it', () => {
      payments.read.and.returnValue(of(payment('APPROVED')));
      show('PENDING_PAYMENT');
      expect(text('.notice')).toContain('Finalizando seu pedido');

      show('CONFIRMED');
      expect(page().textContent).not.toContain('Finalizando seu pedido');
    });
  });

  describe('Comprar novamente', () => {
    const product = (id: string, name: string): Product => ({
      id,
      name,
      unitPurchaseSale: 55,
      category: Category.ELETRONIC
    });
    const button = () => page().querySelector('.pay button') as HTMLButtonElement | null;

    it('is offered only when the order did not end in a purchase', () => {
      show('PENDING_PAYMENT');
      expect(button()).toBeNull();
      show('CONFIRMED');
      expect(button()).toBeNull();
      show('PAYMENT_FAILED');
      expect(button()?.textContent?.trim()).toBe('Comprar novamente');
      show('EXPIRED');
      expect(button()).not.toBeNull();
    });

    it('puts the products in the cart at the price of today and goes there', () => {
      products.readFromCatalog.and.returnValue(of(product('p1', 'Mouse')));
      show('EXPIRED');
      button()?.click();

      expect(products.readFromCatalog).toHaveBeenCalledOnceWith('p1');
      expect(cart.add).toHaveBeenCalledOnceWith(product('p1', 'Mouse'), 2);
      expect(router.navigate).toHaveBeenCalledOnceWith(['/cart']);
    });

    it('names what is no longer for sale, and stays', () => {
      products.readFromCatalog.and.returnValue(throwError(() => ({ status: 404 })));
      show('EXPIRED');
      button()?.click();
      fixture.detectChanges();

      expect(cart.add).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
      expect(text('.notice[role=status]')).toContain('Mouse');
    });

    it('does not put the same products in the cart twice', () => {
      products.readFromCatalog.and.returnValue(of(product('p1', 'Mouse')));
      cart.add.and.returnValue('too-many-units');
      show('EXPIRED');
      button()?.click();
      fixture.detectChanges();

      expect(text('.notice[role=status]')).toContain('Mouse');
      cart.add.and.returnValue('added');
      products.readFromCatalog.calls.reset();
      expect(button()?.disabled ?? false).toBeFalse();
      button()?.click();
      expect(products.readFromCatalog).toHaveBeenCalledTimes(1);
    });
  });

  it('gives up the request when the page is left', () => {
    fixture.destroy();

    expect(answer.observed).toBeFalse();
  });
});
