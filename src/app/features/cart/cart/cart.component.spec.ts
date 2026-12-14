import { LiveAnnouncer } from '@angular/cdk/a11y';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { Subject } from 'rxjs';
import { ProductService } from '../../../core/api/product.service';
import { LOCALE_PROVIDERS } from '../../../core/locale';
import { CartStore } from '../../../core/cart/cart.store';
import { Category } from '../../../core/model/category';
import { Product } from '../../../core/model/product';
import { Role } from '../../../core/model/role';
import { AuthService } from '../../../core/services/auth.service';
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
    TestBed.configureTestingModule({
      imports: [SharedModule, NoopAnimationsModule, RouterTestingModule],
      declarations: [CartComponent, QuantityInputComponent],
      providers: [
        ...LOCALE_PROVIDERS,
        { provide: ProductService, useValue: products },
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
});
