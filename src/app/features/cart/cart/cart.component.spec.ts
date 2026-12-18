import { LiveAnnouncer } from '@angular/cdk/a11y';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { Subject } from 'rxjs';
import { OrderService } from '../../../core/api/order.service';
import { ProductService } from '../../../core/api/product.service';
import { LOCALE_PROVIDERS } from '../../../core/locale';
import { CartStore } from '../../../core/cart/cart.store';
import { Category } from '../../../core/model/category';
import { Order } from '../../../core/model/order';
import { Product } from '../../../core/model/product';
import { Role } from '../../../core/model/role';
import { AuthService } from '../../../core/services/auth.service';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { SharedModule } from '../../../shared/shared.module';
import { QuantityInputComponent } from '../quantity-input/quantity-input.component';
import { CartComponent } from './cart.component';

const product = (id: string, unitPurchaseSale: number): Product => ({
  id,
  name: id,
  unitPurchaseSale,
  category: Category.ELETRONIC
});

describe('CartComponent', () => {
  let answers: Record<string, Subject<Product>>;
  let products: jasmine.SpyObj<ProductService>;
  let announcer: jasmine.SpyObj<LiveAnnouncer>;
  let orders: jasmine.SpyObj<OrderService>;
  let placing: Subject<Order>;
  let snackBar: jasmine.SpyObj<SnackbarService>;
  let cart: CartStore;
  let fixture: ComponentFixture<CartComponent>;

  const page = () => fixture.nativeElement as HTMLElement;
  const texts = (selector: string) =>
    // the currency pipe writes a no-break space after "$", which \s also matches
    Array.from(page().querySelectorAll(selector)).map(found => found.textContent?.trim().replace(/\s+/g, ' '));
  const total = () => texts('.total dd')[0];

  function answer(id: string, unitPurchaseSale: number): void {
    answers[id].next(product(id, unitPurchaseSale));
    answers[id].complete();
  }

  beforeEach(() => {
    sessionStorage.clear();
    answers = {};
    products = jasmine.createSpyObj<ProductService>('ProductService', ['readFromCatalog']);
    products.readFromCatalog.and.callFake(id => (answers[id] = new Subject<Product>()));
    announcer = jasmine.createSpyObj<LiveAnnouncer>('LiveAnnouncer', ['announce']);
    orders = jasmine.createSpyObj<OrderService>('OrderService', ['place']);
    orders.place.and.callFake(() => (placing = new Subject<Order>()));
    snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show']);
    TestBed.configureTestingModule({
      imports: [SharedModule, NoopAnimationsModule, RouterTestingModule],
      declarations: [CartComponent, QuantityInputComponent],
      providers: [
        ...LOCALE_PROVIDERS,
        { provide: ProductService, useValue: products },
        { provide: OrderService, useValue: orders },
        { provide: SnackbarService, useValue: snackBar },
        { provide: LiveAnnouncer, useValue: announcer }
      ]
    });
    TestBed.inject(AuthService).start({ username: 'ana', authorities: [Role.CUSTOMER], authHeader: 'x' });
    cart = TestBed.inject(CartStore);
  });
  afterEach(() => sessionStorage.clear());

  function open(): void {
    fixture = TestBed.createComponent(CartComponent);
    fixture.detectChanges();
  }

  it('says it is empty and asks the API nothing', () => {
    open();

    expect(texts('app-empty-state .title')).toEqual(['Seu carrinho está vazio']);
    expect(products.readFromCatalog).not.toHaveBeenCalled();
    expect(page().querySelector('app-loading')).toBeNull();
  });

  describe('with products', () => {
    beforeEach(() => {
      cart.add(product('mouse', 50), 2);
      cart.add(product('cable', 9.9));
      open();
    });

    it('shows them at once, while it checks them', () => {
      expect(texts('.name')).toEqual(['mouse', 'cable']);
      expect(texts('.subtotal')).toEqual(['R$ 100,00', 'R$ 9,90']);
      expect(total()).toBe('R$ 109,90');
      expect(page().querySelector('app-loading')).not.toBeNull();
    });

    it('takes the current price, and says what it was', () => {
      answer('mouse', 45);
      answer('cable', 9.9);
      fixture.detectChanges();

      expect(total()).toBe('R$ 99,90');
      expect(texts('.changed')).toEqual(['O preço mudou: era R$ 50,00']);
      expect(page().querySelector('app-loading')).toBeNull();
      expect(page().querySelector('.notice')).toBeNull();
    });

    it('keeps a product that left the catalog in sight, but out of the total', () => {
      answers['mouse'].error({ status: 404 });
      answer('cable', 9.9);
      fixture.detectChanges();

      expect(texts('.unavailable .name')).toEqual(['mouse']);
      expect(total()).toBe('R$ 9,90');
      expect(page().querySelectorAll('app-quantity-input').length).toBe(1);

      fixture.componentInstance.remove(cart.lines[0]);
      fixture.detectChanges();
      expect(page().querySelector('.notice')).toBeNull();
    });

    it('does not take a failure for a product that left, and checks again', () => {
      answers['mouse'].error({ status: 503 });
      answer('cable', 8);
      fixture.detectChanges();

      expect(texts('.notice')[0]).toContain('O servidor encontrou um erro');
      expect(texts('.unavailable')).toEqual([]);
      // the answer that did arrive counts
      expect(total()).toBe('R$ 108,00');

      (page().querySelector('.notice button') as HTMLButtonElement).click();
      answer('mouse', 50);
      answer('cable', 8);
      fixture.detectChanges();
      expect(page().querySelector('.notice')).toBeNull();
    });

    it('keeps a change of quantity made while it was checking', () => {
      fixture.debugElement.query(By.directive(QuantityInputComponent)).componentInstance.valueChange.emit(3);
      answer('mouse', 45);
      answer('cable', 9.9);
      fixture.detectChanges();

      expect(cart.lines[0].quantity).toBe(3);
      expect(total()).toBe('R$ 144,90');
    });

    it('does not bring back a product removed while it was checking, and keeps the focus on the page', () => {
      document.body.appendChild(page());
      (page().querySelector('.remove') as HTMLButtonElement).click();
      answer('mouse', 45);
      answer('cable', 9.9);
      fixture.detectChanges();

      expect(texts('.name')).toEqual(['cable']);
      expect(announcer.announce).toHaveBeenCalledOnceWith('mouse saiu do carrinho');
      expect(document.activeElement).toBe(page());
    });

    it('gives up the checks when the page is left', () => {
      fixture.destroy();

      expect(answers['mouse'].observed).toBeFalse();
    });
  });

  describe('ordering', () => {
    let navigate: jasmine.Spy;
    const button = () => page().querySelector('.order') as HTMLButtonElement;
    const error = () => texts('.notice.error')[0];

    beforeEach(() => {
      navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
      cart.add(product('mouse', 50), 2);
      cart.add(product('cable', 10));
      open();
      answer('mouse', 50);
      answer('cable', 10);
      fixture.detectChanges();
    });

    function order(): void {
      button().click();
      fixture.detectChanges();
    }

    function fail(status: number, message = ''): void {
      placing.error({ status, error: { message } });
      fixture.detectChanges();
    }

    it('goes to the order, and only then empties the cart', async () => {
      const lines = cart.lines;
      order();
      expect(orders.place).toHaveBeenCalledOnceWith(lines, cart.orderKey(lines));
      placing.next({ id: 'o1' } as Order);

      expect(navigate).toHaveBeenCalledOnceWith(['/orders', 'o1', 'payment']);
      expect(cart.lines).toEqual(lines);
      await fixture.whenStable();
      expect(cart.lines).toEqual([]);
    });

    it('sends one order on a double click, and holds the cart still meanwhile', () => {
      order();
      fixture.componentInstance.order();

      expect(orders.place).toHaveBeenCalledTimes(1);
      expect(button().disabled).toBeTrue();
      const controls = page().querySelectorAll<HTMLButtonElement>('.remove, app-quantity-input button');
      expect(Array.from(controls).map(control => control.disabled)).toEqual(Array(6).fill(true));
    });

    it('tries again with the same key when the order is in doubt, and with another if the cart changed', () => {
      order();
      fail(0);
      expect(error()).toContain('pode ter sido feito');
      order();
      fail(0);
      fixture.componentInstance.setQuantity(cart.lines[0], 3);
      fixture.detectChanges();
      expect(error()).toBeUndefined();
      order();

      const [first, second, third] = orders.place.calls.allArgs().map(([, key]) => key);
      expect(second).toBe(first);
      expect(third).not.toBe(first);
    });

    it('names the product that lacked stock', () => {
      order();
      fail(409, 'Product mouse does not have enough stock');

      expect(error()).toContain('Não há estoque suficiente de mouse');
      expect(button().disabled).toBeFalse();
    });

    it('checks the catalog again when a product is refused, and then orders without it', () => {
      order();
      fail(400, 'Product mouse not found or inactive');
      answers['mouse'].error({ status: 404 });
      answer('cable', 10);
      fixture.detectChanges();
      expect(texts('.unavailable .name')).toEqual(['mouse']);
      order();

      expect(orders.place.calls.mostRecent().args[0].map(line => line.productId)).toEqual(['cable']);
    });

    it('adds nothing to what the interceptor says of an expired session', () => {
      order();
      fail(401);

      expect(error()).toBeUndefined();
    });

    it('goes on when the page is left, and tells how it ended without changing the page', () => {
      order();
      fixture.destroy();
      placing.next({ id: 'o1' } as Order);

      expect(cart.lines).toEqual([]);
      expect(snackBar.show).toHaveBeenCalledTimes(1);
      expect(navigate).not.toHaveBeenCalled();
    });
  });
});
