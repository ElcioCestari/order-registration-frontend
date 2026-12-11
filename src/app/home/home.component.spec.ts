import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { Role } from '../core/model/role';
import { UserSystem } from '../core/model/user-system';
import { AuthService } from '../core/services/auth.service';
import { ProductService } from '../product/services/product.service';
import { UserService } from '../user/service/user.service';
import { HomeComponent, HomeView, Metric, shortcutsFor } from './home.component';

describe('HomeComponent', () => {
  let auth: AuthService;
  let products: jasmine.SpyObj<ProductService>;
  let users: jasmine.SpyObj<UserService>;
  let component: HomeComponent;

  beforeEach(() => {
    sessionStorage.clear();
    auth = new AuthService();
    products = jasmine.createSpyObj<ProductService>('ProductService', ['count']);
    products.count.and.callFake(status => of(status === 'ACTIVE' ? 12 : 3));
    users = jasmine.createSpyObj<UserService>('UserService', { read: of([{} as UserSystem, {} as UserSystem]) });
    component = new HomeComponent(auth, products, users);
  });

  afterEach(() => sessionStorage.clear());

  const signIn = (...authorities: string[]) => auth.start({ username: 'ana', authorities, authHeader: 'Basic x' });

  /** The latest value, read synchronously: every source here is synchronous. */
  function latest<T>(source: Observable<T>): T {
    let value: T | undefined;
    source.subscribe(next => (value = next)).unsubscribe();
    return value as T;
  }

  it('greets a visitor without calling the API: every endpoint but the sign-up needs a login', () => {
    const view: HomeView = latest(component.view$);

    expect(view.session).toBeNull();
    expect(latest(component.metrics$)).toEqual([]);
    expect(products.count).not.toHaveBeenCalled();
    expect(users.read).not.toHaveBeenCalled();
  });

  it('gives a customer the catalog and no numbers', () => {
    signIn(Role.CUSTOMER);

    expect(latest(component.view$)).toEqual(jasmine.objectContaining({ admin: false }));
    expect(latest(component.metrics$)).toEqual([]);
    expect(products.count).not.toHaveBeenCalled();
  });

  it('gives an ADMIN the real numbers', () => {
    signIn(Role.ADMIN);

    const values = latest(component.metrics$).map(item => [item.label, item.value]);

    expect(values).toEqual([
      ['Produtos à venda', 12],
      ['Produtos fora do catálogo', 3],
      ['Usuários', 2]
    ]);
  });

  it('shows each number as loading until it arrives', () => {
    const answer = new Subject<number>();
    products.count.and.returnValue(answer);
    signIn(Role.ADMIN);
    const seen: Metric[][] = [];
    const subscription = component.metrics$.subscribe(metrics => seen.push(metrics));

    expect(seen[0].map(item => item.value)).toEqual([null, null, null]);
    expect(seen[seen.length - 1].map(item => item.value)).toEqual([null, null, 2]);

    answer.next(7);
    expect(seen[seen.length - 1].map(item => item.value)).toEqual([7, 7, 2]);
    subscription.unsubscribe();
  });

  it('keeps the other numbers when one fails, and reads again on retry', () => {
    users.read.and.returnValue(throwError(() => ({ status: 500 })));
    signIn(Role.ADMIN);
    const seen: Metric[][] = [];
    const subscription = component.metrics$.subscribe(metrics => seen.push(metrics));

    const failed = seen[seen.length - 1];
    expect(failed.map(item => item.value)).toEqual([12, 3, null]);
    expect(component.hasError(failed)).toBeTrue();

    users.read.and.returnValue(of([{} as UserSystem]));
    component.retry();

    const retried = seen[seen.length - 1];
    expect(retried.map(item => item.value)).toEqual([12, 3, 1]);
    expect(component.hasError(retried)).toBeFalse();
    subscription.unsubscribe();
  });

  describe('shortcuts', () => {
    it('are the catalog for a customer', () => {
      expect(shortcutsFor([Role.CUSTOMER]).map(item => item.link)).toEqual(['/products']);
    });

    it('are the create pages for an ADMIN', () => {
      expect(shortcutsFor([Role.ADMIN]).map(item => item.link)).toEqual(['/products/create', '/user/create']);
    });

    it('are none for a visitor', () => {
      expect(shortcutsFor([])).toEqual([]);
    });
  });
});

describe('ProductService.count', () => {
  it('reads one product of the status and returns how many there are', () => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    const http = TestBed.inject(HttpTestingController);
    let count: number | undefined;

    TestBed.inject(ProductService)
      .count('ACTIVE')
      .subscribe(value => (count = value));

    const request = http.expectOne(
      req => req.url === `${environment.apiUrl}/admin/products` && req.params.get('status') === 'ACTIVE'
    );
    expect(String(request.request.params.get('size'))).toBe('1');
    request.flush({ content: [{}], totalElements: 42 });
    expect(count).toBe(42);
    http.verify();
  });
});
