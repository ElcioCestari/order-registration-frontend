import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { AdminOrderService } from '../../core/api/admin-order.service';
import { OrderService } from '../../core/api/order.service';
import { Order } from '../../core/model/order';
import { Page } from '../../core/model/page';
import { environment } from '../../../environments/environment';
import { Role } from '../../core/model/role';
import { User } from '../../core/model/user';
import { AuthService } from '../../core/services/auth.service';
import { ProductService } from '../../core/api/product.service';
import { UserService } from '../../core/api/user.service';
import { HomeComponent, HomeView, Metric, RecentOrders, shortcutsFor } from './home.component';
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';

const order = (id: string): Order => ({
  id,
  status: 'PENDING_PAYMENT',
  items: [],
  total: 10,
  createdAt: '2026-12-14T15:00:00Z'
});

const pageOf = (content: Order[]): Page<Order> => ({
  content,
  totalElements: content.length,
  totalPages: 1,
  number: 0,
  size: 3,
  first: true,
  last: true,
  empty: content.length === 0
});

describe('HomeComponent', () => {
  let auth: AuthService;
  let products: jasmine.SpyObj<ProductService>;
  let users: jasmine.SpyObj<UserService>;
  let orders: jasmine.SpyObj<OrderService>;
  let adminOrders: jasmine.SpyObj<AdminOrderService>;
  let component: HomeComponent;

  beforeEach(() => {
    sessionStorage.clear();
    auth = new AuthService();
    products = jasmine.createSpyObj<ProductService>('ProductService', ['count']);
    products.count.and.callFake(status => of(status === 'ACTIVE' ? 12 : 3));
    users = jasmine.createSpyObj<UserService>('UserService', { read: of([{} as User, {} as User]) });
    orders = jasmine.createSpyObj<OrderService>('OrderService', ['readPage']);
    orders.readPage.and.returnValue(of(pageOf([order('o1'), order('o2')])));
    adminOrders = jasmine.createSpyObj<AdminOrderService>('AdminOrderService', ['count']);
    adminOrders.count.and.callFake(status =>
      of(({ PENDING_PAYMENT: 5, CONFIRMED: 20, PAYMENT_FAILED: 2, EXPIRED: 1 } as const)[status])
    );
    component = new HomeComponent(auth, products, users, orders, adminOrders);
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
    expect(adminOrders.count).not.toHaveBeenCalled();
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
      ['Usuários', 2],
      ['Aguardando pagamento', 5],
      ['Confirmado', 20],
      ['Pagamento recusado', 2],
      ['Expirado', 1]
    ]);
  });

  it('links each order number to the orders list already filtered by its status', () => {
    signIn(Role.ADMIN);

    const orderMetrics = latest(component.metrics$).slice(3);

    expect(orderMetrics.map(item => [item.link, item.query])).toEqual([
      ['/admin/orders', { status: 'PENDING_PAYMENT' }],
      ['/admin/orders', { status: 'CONFIRMED' }],
      ['/admin/orders', { status: 'PAYMENT_FAILED' }],
      ['/admin/orders', { status: 'EXPIRED' }]
    ]);
  });

  it('shows each number as loading until it arrives', () => {
    const answer = new Subject<number>();
    products.count.and.returnValue(answer);
    signIn(Role.ADMIN);
    const seen: Metric[][] = [];
    const subscription = component.metrics$.subscribe(metrics => seen.push(metrics));

    expect(seen[0].map(item => item.value)).toEqual([null, null, 2, 5, 20, 2, null]);
    expect(seen[seen.length - 1].map(item => item.value)).toEqual([null, null, 2, 5, 20, 2, 1]);

    answer.next(7);
    expect(seen[seen.length - 1].map(item => item.value)).toEqual([7, 7, 2, 5, 20, 2, 1]);
    subscription.unsubscribe();
  });

  it('keeps the other numbers when one fails, and reads again on retry', () => {
    users.read.and.returnValue(throwError(() => ({ status: 500 })));
    signIn(Role.ADMIN);
    const seen: Metric[][] = [];
    const subscription = component.metrics$.subscribe(metrics => seen.push(metrics));

    const failed = seen[seen.length - 1];
    expect(failed.map(item => item.value)).toEqual([12, 3, null, 5, 20, 2, 1]);
    expect(component.hasError(failed)).toBeTrue();

    users.read.and.returnValue(of([{} as User]));
    component.retry();

    const retried = seen[seen.length - 1];
    expect(retried.map(item => item.value)).toEqual([12, 3, 1, 5, 20, 2, 1]);
    expect(component.hasError(retried)).toBeFalse();
    subscription.unsubscribe();
  });

  describe('recent orders', () => {
    it('are the three latest of a customer, and only theirs', () => {
      signIn(Role.CUSTOMER);

      const recent = latest(component.recentOrders$) as RecentOrders;

      expect(orders.readPage).toHaveBeenCalledOnceWith(0, 3);
      expect(recent.orders.map(item => item.id)).toEqual(['o1', 'o2']);
      expect(recent.loading).toBeFalse();
    });

    it('are not read for a visitor or an ADMIN', () => {
      expect(latest(component.recentOrders$)).toBeNull();
      signIn(Role.ADMIN);
      expect(latest(component.recentOrders$)).toBeNull();
      expect(orders.readPage).not.toHaveBeenCalled();
    });

    it('show loading first, then a reason when they fail, and read again on retry', () => {
      const answer = new Subject<Page<Order>>();
      orders.readPage.and.returnValue(answer);
      signIn(Role.CUSTOMER);
      const seen: (RecentOrders | null)[] = [];
      const subscription = component.recentOrders$.subscribe(next => seen.push(next));

      expect(seen[seen.length - 1]?.loading).toBeTrue();
      answer.error({ status: 500 });
      expect(seen[seen.length - 1]?.error).toBeTruthy();

      orders.readPage.and.returnValue(of(pageOf([order('o3')])));
      component.retry();
      expect(seen[seen.length - 1]?.orders.map(item => item.id)).toEqual(['o3']);
      expect(seen[seen.length - 1]?.error).toBeUndefined();
      subscription.unsubscribe();
    });

    it('are empty, without error, for a customer who never ordered', () => {
      orders.readPage.and.returnValue(of(pageOf([])));
      signIn(Role.CUSTOMER);

      expect(latest(component.recentOrders$)).toEqual({ loading: false, orders: [] });
    });
  });

  describe('shortcuts', () => {
    it('are the catalog for a customer', () => {
      expect(shortcutsFor([Role.CUSTOMER]).map(item => item.link)).toEqual(['/catalog', '/orders']);
    });

    it('are the create pages for an ADMIN', () => {
      expect(shortcutsFor([Role.ADMIN]).map(item => item.link)).toEqual(['/admin/products/new', '/admin/users/new']);
    });

    it('are none for a visitor', () => {
      expect(shortcutsFor([])).toEqual([]);
    });
  });
});

describe('ProductService.count', () => {
  it('reads one product of the status and returns how many there are', () => {
    TestBed.configureTestingModule({
      imports: [],
      providers: [provideHttpClient(withXhr(), withInterceptorsFromDi()), provideHttpClientTesting()]
    });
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
