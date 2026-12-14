import { LiveAnnouncer } from '@angular/cdk/a11y';
import { ElementRef } from '@angular/core';
import { ActivatedRoute, convertToParamMap, ParamMap, Params, Router } from '@angular/router';
import { BehaviorSubject, firstValueFrom, of, Subject } from 'rxjs';
import { ProductService } from '../../../core/api/product.service';
import { AddResult, CartStore } from '../../../core/cart/cart.store';
import { Page } from '../../../core/model/page';
import { Product } from '../../../core/model/product';
import { AuthService } from '../../../core/services/auth.service';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { CatalogComponent } from './catalog.component';

/** A page of the API; the catalog asks for 12 at a time. */
function page(names: string[], number = 0, totalElements = 30): Page<Product> {
  return {
    content: names.map(name => ({ id: name, name } as Product)),
    totalElements,
    totalPages: Math.ceil(totalElements / 12),
    number,
    size: 12,
    first: number === 0,
    last: false,
    empty: names.length === 0
  };
}

describe('CatalogComponent', () => {
  // every request gets its own Subject, so the test decides when (and in which order) each one answers
  let reads: Subject<Page<Product>>[];
  let products: jasmine.SpyObj<ProductService>;
  let address: BehaviorSubject<ParamMap>;
  let router: jasmine.SpyObj<Router>;
  let host: jasmine.SpyObj<HTMLElement>;
  let cart: jasmine.SpyObj<CartStore>;
  let snackBar: jasmine.SpyObj<SnackbarService>;
  let announcer: jasmine.SpyObj<LiveAnnouncer>;
  let component: CatalogComponent;

  const open = (params: Params) => address.next(convertToParamMap(params));
  const names = () => component.products.map(product => product.name);

  beforeEach(() => {
    reads = [];
    products = jasmine.createSpyObj<ProductService>('ProductService', ['readCatalog']);
    products.readCatalog.and.callFake(() => {
      reads.push(new Subject<Page<Product>>());
      return reads[reads.length - 1];
    });
    address = new BehaviorSubject<ParamMap>(convertToParamMap({}));
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    host = jasmine.createSpyObj<HTMLElement>('HTMLElement', ['scrollIntoView']);
    const route = { queryParamMap: address } as unknown as ActivatedRoute;
    const auth = jasmine.createSpyObj<AuthService>('AuthService', { hasAnyRole: true });
    cart = jasmine.createSpyObj<CartStore>('CartStore', ['add'], {
      lines$: of([{ productId: 'A', name: 'A', unitPrice: 10, quantity: 2 }])
    });
    snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show']);
    announcer = jasmine.createSpyObj<LiveAnnouncer>('LiveAnnouncer', ['announce']);
    component = new CatalogComponent(products, route, router, new ElementRef(host), auth, cart, snackBar, announcer);
  });

  afterEach(() => component.ngOnDestroy());

  describe('what the address asks for', () => {
    it('is the first page by name when it says nothing', () => {
      component.ngOnInit();

      expect(products.readCatalog).toHaveBeenCalledOnceWith(12, 0, 'name');
    });

    it('is the page, counted from 1, and the order', () => {
      open({ page: '3', sort: 'price-desc' });
      component.ngOnInit();

      expect(products.readCatalog).toHaveBeenCalledOnceWith(12, 2, 'unitPurchaseSale,desc,name');
    });

    ['0', '-1', '1.5', 'abc', '99999999999'].forEach(invalid => {
      it(`is the first page by name for page=${invalid} and an unknown order`, () => {
        open({ page: invalid, sort: 'unitPurchasePrice' });
        component.ngOnInit();

        expect(products.readCatalog).toHaveBeenCalledOnceWith(12, 0, 'name');
      });
    });

    it('is loaded again when it changes, as on the back button', () => {
      component.ngOnInit();
      reads[0].next(page(['A']));

      open({ page: '2' });
      expect(component.loading).toBeTrue();
      expect(names()).toEqual(['A']);

      reads[1].next(page(['B'], 1));
      expect(component.loading).toBeFalse();
      expect(names()).toEqual(['B']);
      expect(component.view.page).toBe(1);
    });

    it('wins over an older one whose answer arrives late', () => {
      component.ngOnInit();
      open({ page: '2' });
      open({ page: '3' });

      reads[2].next(page(['C'], 2));
      reads[1].next(page(['B'], 1));

      expect(names()).toEqual(['C']);
    });
  });

  describe('the controls only change the address', () => {
    const lastNavigation = () => router.navigate.calls.mostRecent().args[1];

    beforeEach(() => {
      open({ page: '2', sort: 'price-asc' });
      component.ngOnInit();
      reads[0].next(page(['A'], 1));
    });

    it('keeps the order on another page', () => {
      component.goToPage({ pageIndex: 2, pageSize: 12, length: 30 });

      expect(lastNavigation()?.queryParams).toEqual({ page: 3, sort: 'price-asc' });
      expect(products.readCatalog).toHaveBeenCalledTimes(1);
    });

    it('goes back to the first page in another order', () => {
      component.sortBy(component.sorts[2]);

      expect(lastNavigation()?.queryParams).toEqual({ page: null, sort: 'price-desc' });
    });

    it('leaves the defaults out of it', () => {
      component.sortBy(component.sorts[0]);

      expect(lastNavigation()?.queryParams).toEqual({ page: null, sort: null });
    });
  });

  it('goes to the last page when asked for one past the end, without leaving it in the history', () => {
    open({ page: '9' });
    component.ngOnInit();
    reads[0].next(page([], 8, 30));

    const [, extras] = router.navigate.calls.mostRecent().args;
    expect(extras?.queryParams).toEqual({ page: 3, sort: null });
    expect(extras?.replaceUrl).toBeTrue();
    expect(component.isEmpty).toBeFalse();
  });

  it('says it is empty only when the API answered with no products at all', () => {
    component.ngOnInit();
    expect(component.isEmpty).toBeFalse();

    reads[0].next(page([], 0, 0));
    expect(component.isEmpty).toBeTrue();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('shows why a page failed, instead of the products of another, and tries it again', () => {
    component.ngOnInit();
    reads[0].next(page(['A']));
    open({ page: '2' });
    reads[1].error({ status: 503 });

    expect(names()).toEqual([]);
    expect(component.loadError).toContain('O servidor encontrou um erro');
    expect(component.isEmpty).toBeFalse();

    component.retry();
    expect(products.readCatalog.calls.mostRecent().args).toEqual([12, 1, 'name']);
    reads[2].next(page(['B'], 1));
    expect(component.loadError).toBeUndefined();
    expect(names()).toEqual(['B']);
  });

  it('goes to the top with another page, but stays put when the same one is loaded', () => {
    component.ngOnInit();
    reads[0].next(page(['A']));
    expect(host.scrollIntoView).not.toHaveBeenCalled();

    open({ sort: 'price-asc' });
    reads[1].next(page(['B']));
    expect(host.scrollIntoView).not.toHaveBeenCalled();

    open({ page: '2', sort: 'price-asc' });
    reads[2].next(page(['C'], 1));
    expect(host.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  describe('the cart', () => {
    const product = { id: 'A', name: 'Mouse' } as Product;

    it('says how many units it has of each product', async () => {
      expect([...(await firstValueFrom(component.inCart$))]).toEqual([['A', 2]]);
    });

    it('takes a product, and says so to who cannot see the number change', () => {
      cart.add.and.returnValue('added');
      component.addToCart(product);

      expect(cart.add).toHaveBeenCalledOnceWith(product);
      expect(announcer.announce).toHaveBeenCalledOnceWith('Mouse adicionado ao carrinho');
      expect(snackBar.show).not.toHaveBeenCalled();
    });

    const refusals: [AddResult, string][] = [
      ['too-many-products', 'O carrinho aceita até 50 produtos diferentes'],
      ['too-many-units', 'O carrinho aceita até 999 unidades de cada produto']
    ];
    refusals.forEach(([result, message]) => {
      it(`explains a refusal: ${result}`, () => {
        cart.add.and.returnValue(result);
        component.addToCart(product);

        expect(snackBar.show).toHaveBeenCalledOnceWith(message, false);
        expect(announcer.announce).not.toHaveBeenCalled();
      });
    });
  });

  it('gives up the request when the page is left', () => {
    component.ngOnInit();
    component.ngOnDestroy();

    expect(reads[0].observed).toBeFalse();
  });
});
