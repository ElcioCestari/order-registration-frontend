import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { map, Subject, Subscription } from 'rxjs';
import { OrderService } from '../../../core/api/order.service';
import { errorReason } from '../../../core/http/api-error';
import { Order } from '../../../core/model/order';
import { SnackbarService } from '../../../core/services/snackbar.service';

export const PAGE_SIZE = 10;

/** The short number the customer reads out and sees: the first characters of the id. */
export const shortId = (id: string): string => id.slice(0, 8);

/** The customer's orders, the newest first. */
@Component({
  selector: 'app-orders',
  templateUrl: './orders.component.html',
  styleUrls: ['./orders.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class OrdersComponent implements OnInit, OnDestroy {
  readonly PAGE_SIZE = PAGE_SIZE;
  readonly columns = ['createdAt', 'number', 'items', 'total', 'status'];
  /** Below 600 px the table becomes a list of cards; width only, so a phone held sideways counts too. */
  readonly isHandset$ = this.responsive.observe('(max-width: 599.98px)').pipe(map(state => state.matches));
  readonly shortId = shortId;

  orders: Order[] = [];
  totalElements = 0;
  page = 0;
  loading = true;
  /** Why the page did not load. */
  loadError?: string;

  private request?: Subscription;
  private readonly destroyed = new Subject<void>();

  constructor(
    private readonly service: OrderService,
    private readonly snackbar: SnackbarService,
    private readonly responsive: BreakpointObserver
  ) {}

  ngOnInit(): void {
    this.load(0);
  }

  ngOnDestroy(): void {
    this.request?.unsubscribe();
    this.destroyed.next();
    this.destroyed.complete();
  }

  load(page: number): void {
    this.request?.unsubscribe();
    this.loading = true;
    this.loadError = undefined;
    this.request = this.service.readPage(page, PAGE_SIZE).subscribe({
      next: result => {
        this.orders = result.content;
        this.totalElements = result.totalElements;
        this.page = result.number;
        this.loading = false;
      },
      error: err => {
        this.loadError = errorReason(err);
        this.loading = false;
      }
    });
  }

  get isEmpty(): boolean {
    return !this.loading && !this.loadError && this.totalElements === 0;
  }

  /** Units, not lines: three of the same product count three. */
  units(order: Order): number {
    return order.items.reduce((sum, item) => sum + item.quantity, 0);
  }

  /** Copies the whole id, which the short number only starts. */
  copyId(order: Order): void {
    navigator.clipboard
      .writeText(order.id)
      .then(() => this.snackbar.show('Número do pedido copiado'))
      .catch(() => this.snackbar.show('Não foi possível copiar o número do pedido', false));
  }
}
