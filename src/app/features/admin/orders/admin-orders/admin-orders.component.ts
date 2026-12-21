import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { map, Subscription } from 'rxjs';
import { AdminOrderService } from '../../../../core/api/admin-order.service';
import { UserService } from '../../../../core/api/user.service';
import { errorReason } from '../../../../core/http/api-error';
import { Order, OrderStatus } from '../../../../core/model/order';
import { User } from '../../../../core/model/user';
import { statusDisplay } from '../../../../shared/labels';

export const PAGE_SIZE = 10;

/** The status chips: "all" first, then the four an order can have. */
export const STATUS_FILTERS: readonly { value?: OrderStatus; label: string }[] = [
  { label: 'Todos' },
  ...(['PENDING_PAYMENT', 'CONFIRMED', 'PAYMENT_FAILED', 'EXPIRED'] as const).map(value => ({
    value,
    label: statusDisplay('order', value).label
  }))
];

/** Every customer's orders, with the status and the customer to filter by. Read only. */
@Component({
  selector: 'app-admin-orders',
  templateUrl: './admin-orders.component.html',
  styleUrls: ['./admin-orders.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class AdminOrdersComponent implements OnInit, OnDestroy {
  readonly PAGE_SIZE = PAGE_SIZE;
  readonly filters = STATUS_FILTERS;
  readonly columns = ['createdAt', 'number', 'customer', 'total', 'status'];
  /** Below 600 px the table becomes a list of cards; width only, so a phone held sideways counts too. */
  readonly isHandset$ = this.responsive.observe('(max-width: 599.98px)').pipe(map(state => state.matches));

  orders: Order[] = [];
  totalElements = 0;
  page = 0;
  loading = true;
  /** Why the page did not load. */
  loadError?: string;
  status?: OrderStatus;
  customerId?: string;
  /** The customers to choose from; empty if they could not be read (the status filter still works). */
  customers: User[] = [];

  private usernames = new Map<string, string>();
  private request?: Subscription;
  private readonly usersRequest: Subscription;

  constructor(
    private readonly service: AdminOrderService,
    users: UserService,
    route: ActivatedRoute,
    private readonly responsive: BreakpointObserver
  ) {
    // the home's indicators link here with ?status=…: anything else in the URL is ignored
    const asked = route.snapshot.queryParamMap.get('status');
    this.status = STATUS_FILTERS.find(filter => filter.value === asked)?.value;
    this.usersRequest = users.read().subscribe({
      next: list => {
        this.customers = list.filter(user => user.id);
        this.usernames = new Map(this.customers.map(user => [user.id as string, user.username]));
      },
      error: () => (this.customers = [])
    });
  }

  ngOnInit(): void {
    this.load(0);
  }

  ngOnDestroy(): void {
    this.request?.unsubscribe();
    this.usersRequest.unsubscribe();
  }

  load(page: number): void {
    this.request?.unsubscribe();
    this.loading = true;
    this.loadError = undefined;
    this.request = this.service
      .readPage(page, PAGE_SIZE, { status: this.status, customerId: this.customerId })
      .subscribe({
        next: result => {
          this.orders = result.content;
          this.totalElements = result.totalElements;
          this.page = result.number;
          this.loading = false;
        },
        error: err => {
          this.orders = [];
          this.totalElements = 0;
          this.loadError = errorReason(err);
          this.loading = false;
        }
      });
  }

  filterByStatus(status?: OrderStatus): void {
    this.status = status;
    this.load(0);
  }

  filterByCustomer(customerId?: string): void {
    this.customerId = customerId;
    this.load(0);
  }

  get isEmpty(): boolean {
    return !this.loading && !this.loadError && this.totalElements === 0;
  }

  get filtered(): boolean {
    return !!this.status || !!this.customerId;
  }

  /** The username when the users were read; the short id otherwise. */
  customerOf(order: Order): string {
    const id = order.customerId ?? '';
    return this.usernames.get(id) ?? id.slice(0, 8);
  }

  shortId(order: Order): string {
    return order.id.slice(0, 8);
  }
}
