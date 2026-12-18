import { Component, ChangeDetectionStrategy } from '@angular/core';
import {
  catchError,
  combineLatest,
  distinctUntilChanged,
  map,
  Observable,
  of,
  startWith,
  Subject,
  switchMap
} from 'rxjs';
import { AdminOrderService } from '../../core/api/admin-order.service';
import { OrderService } from '../../core/api/order.service';
import { errorReason } from '../../core/http/api-error';
import { Order, OrderStatus } from '../../core/model/order';
import { Role } from '../../core/model/role';
import { StatusDisplay, statusDisplay } from '../../shared/labels';
import { AuthService, Session } from '../../core/services/auth.service';
import { ProductService } from '../../core/api/product.service';
import { UserService } from '../../core/api/user.service';

/** One number on the ADMIN's home: null while it loads, and error when it could not be read. */
export interface Metric {
  label: string;
  icon: string;
  link: string;
  /** The list's filter this number stands for, so the link opens it already filtered. */
  query?: { status: OrderStatus };
  value: number | null;
  error: boolean;
}

export interface Shortcut {
  label: string;
  icon: string;
  link: string;
}

/** The customer's latest orders: loading until read, and the reason when they could not be. */
export interface RecentOrders {
  loading: boolean;
  orders: Order[];
  error?: string;
}

/** How many orders the home shows: the rest is one click away, in "Meus pedidos". */
export const RECENT_ORDERS = 3;

export interface HomeView {
  session: Session | null;
  admin: boolean;
  shortcuts: Shortcut[];
}

/**
 * The first page, by profile (plan 10.4). A visitor gets the store and "Entrar", and no API call: every
 * endpoint but the sign-up needs a login. A customer gets a greeting, the catalog and the latest orders. An ADMIN gets real
 * numbers, each read on its own, so one failing does not hide the others.
 */
@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class HomeComponent {
  readonly view$: Observable<HomeView> = this.auth.current$.pipe(
    map(session => {
      const roles = session?.authorities ?? [];
      return { session, admin: roles.includes(Role.ADMIN), shortcuts: shortcutsFor(roles) };
    })
  );

  private readonly reload$ = new Subject<void>();

  /** Only an ADMIN's: anyone else gets an empty list and sends no request. */
  readonly metrics$: Observable<Metric[]> = combineLatest([
    this.auth.isAdmin$,
    this.reload$.pipe(startWith(undefined))
  ]).pipe(
    switchMap(([admin]) =>
      admin
        ? combineLatest([
            metric('Produtos à venda', 'storefront', '/admin/products', this.products.count('ACTIVE')),
            metric('Produtos fora do catálogo', 'visibility_off', '/admin/products', this.products.count('INACTIVE')),
            metric('Usuários', 'group', '/admin/users', this.users.read().pipe(map(list => list.length))),
            ...ORDER_METRICS.map(({ status, icon }) =>
              metric(statusDisplay('order', status).label, icon, '/admin/orders', this.adminOrders.count(status), {
                status
              })
            )
          ])
        : of([])
    )
  );

  /** Only a customer's: anyone else gets nothing and sends no request. Read again on retry. */
  readonly recentOrders$: Observable<RecentOrders | null> = combineLatest([
    this.auth.current$.pipe(
      map(session => !!session?.authorities.includes(Role.CUSTOMER)),
      distinctUntilChanged()
    ),
    this.reload$.pipe(startWith(undefined))
  ]).pipe(
    switchMap(([customer]) =>
      customer
        ? this.orders.readPage(0, RECENT_ORDERS).pipe(
            map(page => ({ loading: false, orders: page.content })),
            catchError(error => of({ loading: false, orders: [], error: errorReason(error) })),
            startWith({ loading: true, orders: [] })
          )
        : of(null)
    )
  );

  constructor(
    private readonly auth: AuthService,
    private readonly products: ProductService,
    private readonly users: UserService,
    private readonly orders: OrderService,
    private readonly adminOrders: AdminOrderService
  ) {}

  statusOf(order: Order): StatusDisplay {
    return statusDisplay('order', order.status);
  }

  /** The status's text color, from the tokens' state palette. */
  colorOf(order: Order): string {
    const { tone } = this.statusOf(order);
    return tone === 'neutral' ? 'var(--color-text-secondary)' : `var(--color-${tone}-text)`;
  }

  /** The short number the orders list shows. */
  shortId(order: Order): string {
    return order.id.slice(0, 8);
  }

  hasError(metrics: Metric[]): boolean {
    return metrics.some(item => item.error);
  }

  retry(): void {
    this.reload$.next();
  }
}

/** The ADMIN's order counts: one per status, in the order an order goes through them. */
const ORDER_METRICS: readonly { status: OrderStatus; icon: string }[] = [
  { status: 'PENDING_PAYMENT', icon: 'schedule' },
  { status: 'CONFIRMED', icon: 'check_circle' },
  { status: 'PAYMENT_FAILED', icon: 'cancel' },
  { status: 'EXPIRED', icon: 'timer_off' }
];

function metric(
  label: string,
  icon: string,
  link: string,
  source: Observable<number>,
  query?: { status: OrderStatus }
): Observable<Metric> {
  const base = { label, icon, link, query };
  return source.pipe(
    map(value => ({ ...base, value, error: false })),
    catchError(() => of({ ...base, value: null, error: true })),
    startWith({ ...base, value: null, error: false })
  );
}

/** What each role does most, one click away. */
export function shortcutsFor(roles: readonly string[]): Shortcut[] {
  const shortcuts: Shortcut[] = [];
  if (roles.includes(Role.CUSTOMER)) {
    shortcuts.push(
      { label: 'Ver o catálogo', icon: 'storefront', link: '/catalog' },
      { label: 'Meus pedidos', icon: 'receipt_long', link: '/orders' }
    );
  }
  if (roles.includes(Role.ADMIN)) {
    shortcuts.push(
      { label: 'Novo produto', icon: 'add', link: '/admin/products/new' },
      { label: 'Novo usuário', icon: 'person_add', link: '/admin/users/new' }
    );
  }
  return shortcuts;
}
