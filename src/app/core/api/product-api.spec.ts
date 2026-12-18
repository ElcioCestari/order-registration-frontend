import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { Category } from '../model/category';
import { Page } from '../model/page';
import { Product } from '../model/product';
import { ProductService } from './product.service';
import { CatalogProductResponse, parsePrice, ProductResponse, toProduct, toProductRequest } from './product-api';
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';

describe('product API', () => {
  const adminResponse: ProductResponse = {
    id: 'p1',
    name: 'Teclado',
    description: 'ABNT2',
    unitPurchasePrice: '120.00',
    unitPurchaseSale: '199.90',
    category: Category.ELETRONIC,
    status: 'ACTIVE'
  };

  describe('parsePrice', () => {
    it('reads the API strings as numbers, so prices add up instead of joining (B10)', () => {
      const sum = (parsePrice('10.00') ?? 0) + (parsePrice('5.00') ?? 0);

      expect(sum).toBe(15);
    });

    it('treats a missing or unreadable price as no price, never NaN', () => {
      expect(parsePrice(null)).toBeUndefined();
      expect(parsePrice('')).toBeUndefined();
      expect(parsePrice('abc')).toBeUndefined();
    });
  });

  describe('toProduct', () => {
    it('turns the ADMIN view into a product with numeric prices', () => {
      expect(toProduct(adminResponse)).toEqual({
        id: 'p1',
        name: 'Teclado',
        description: 'ABNT2',
        unitPurchasePrice: 120,
        unitPurchaseSale: 199.9,
        category: Category.ELETRONIC,
        status: 'ACTIVE'
      });
    });

    it('turns the catalog view into a product with no cost price or status', () => {
      const catalog: CatalogProductResponse = {
        id: 'p1',
        name: 'Teclado',
        description: null,
        unitPurchaseSale: '199.90',
        category: Category.ELETRONIC
      };

      const product = toProduct(catalog);

      expect(product).toEqual({
        id: 'p1',
        name: 'Teclado',
        description: undefined,
        unitPurchaseSale: 199.9,
        category: Category.ELETRONIC
      });
      expect('unitPurchasePrice' in product).toBeFalse();
    });
  });

  it('sends only the fields the API takes: no id or status in the body', () => {
    const product: Product = { ...toProduct(adminResponse) };

    expect(toProductRequest(product)).toEqual({
      name: 'Teclado',
      description: 'ABNT2',
      unitPurchasePrice: 120,
      unitPurchaseSale: 199.9,
      category: Category.ELETRONIC
    });
  });

  describe('ProductService', () => {
    let http: HttpTestingController;
    let service: ProductService;

    beforeEach(() => {
      TestBed.configureTestingModule({
        imports: [],
        providers: [provideHttpClient(withXhr(), withInterceptorsFromDi()), provideHttpClientTesting()]
      });
      http = TestBed.inject(HttpTestingController);
      service = TestBed.inject(ProductService);
    });

    afterEach(() => http.verify());

    it('converts every product of a page', () => {
      let page: Page<Product> | undefined;
      service.read(10, 0).subscribe(result => (page = result));

      http
        .expectOne(req => req.url === `${environment.apiUrl}/admin/products`)
        .flush({ content: [adminResponse], totalElements: 1 });

      expect(page?.content[0].unitPurchaseSale).toBe(199.9);
      expect(page?.totalElements).toBe(1);
    });

    it('asks the ADMIN view only for the status and the order that were chosen', () => {
      service.read(10, 0).subscribe();
      const all = http.expectOne(req => req.url === `${environment.apiUrl}/admin/products`);
      expect(all.request.params.toString()).toBe('size=10&page=0');
      all.flush({ content: [], totalElements: 0 });

      service.read(5, 2, { status: 'INACTIVE', sort: 'unitPurchasePrice,desc' }).subscribe();
      const some = http.expectOne(req => req.url === `${environment.apiUrl}/admin/products`);
      expect(some.request.params.toString()).toBe('size=5&page=2&status=INACTIVE&sort=unitPurchasePrice,desc');
      some.flush({ content: [], totalElements: 0 });
    });

    it('reads the catalog in the order asked for', () => {
      let page: Page<Product> | undefined;
      service.readCatalog(12, 1, 'unitPurchaseSale,desc,name').subscribe(result => (page = result));

      const request = http.expectOne(req => req.url === `${environment.apiUrl}/products`);
      expect(request.request.params.toString()).toBe('size=12&page=1&sort=unitPurchaseSale,desc,name');
      request.flush({ content: [{ ...adminResponse, unitPurchaseSale: '10.00' }], totalElements: 13 });

      expect(page?.content[0].unitPurchaseSale).toBe(10);
    });

    it('converts the product a write returns, and sends the request shape', () => {
      let saved: Product | undefined;
      service.update(toProduct(adminResponse)).subscribe(result => (saved = result));

      const request = http.expectOne(`${environment.apiUrl}/admin/products/p1`);
      expect(request.request.body).toEqual(jasmine.objectContaining({ unitPurchaseSale: 199.9 }));
      expect(request.request.body.id).toBeUndefined();
      request.flush(adminResponse);

      expect(saved?.unitPurchasePrice).toBe(120);
    });
  });
});
