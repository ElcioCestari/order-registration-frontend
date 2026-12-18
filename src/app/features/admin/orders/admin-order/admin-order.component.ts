import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { AdminOrderService } from '../../../../core/api/admin-order.service';
import { UserService } from '../../../../core/api/user.service';
import { errorReason } from '../../../../core/http/api-error';
import { Order } from '../../../../core/model/order';
import { Payment } from '../../../../core/model/payment';
import { paymentMethodLabel } from '../../../../shared/labels';
import { timelineOf, TimelineStep } from '../../../orders/order-timeline';

/** Any customer's order, with its payment. Read only: the API neither edits nor cancels orders. */
@Component({
  selector: 'app-admin-order',
  templateUrl: './admin-order.component.html',
  styleUrls: ['./admin-order.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class AdminOrderComponent implements OnInit, OnDestroy {
  readonly methodLabel = paymentMethodLabel;

  /** Undefined while it loads. */
  order?: Order;
  /** Why it did not load. */
  loadError?: string;
  /** The username of who placed it; the id is shown while it is unknown. */
  customer?: string;
  payment?: Payment;
  paymentRead = false;
  /** Why the payment did not load: the order is shown anyway. */
  paymentError?: string;

  // the route is admin/orders/:id, so the id is always there
  private readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  private readonly destroyed = new Subject<void>();

  constructor(
    private readonly orders: AdminOrderService,
    private readonly users: UserService,
    private readonly route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.destroyed.next();
    this.destroyed.complete();
  }

  get timeline(): TimelineStep[] {
    return this.order ? timelineOf(this.order.status) : [];
  }

  load(): void {
    this.loadError = undefined;
    this.orders
      .read(this.id)
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: order => {
          this.order = order;
          this.customer = order.customerId;
          this.loadPayment();
          this.loadCustomer(order.customerId);
        },
        error: err => (this.loadError = errorReason(err, { 404: 'Não encontramos este pedido.' }))
      });
  }

  loadPayment(): void {
    this.paymentError = undefined;
    this.orders
      .readPayment(this.id)
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: payment => {
          this.payment = payment;
          this.paymentRead = true;
        },
        error: err => (this.paymentError = errorReason(err))
      });
  }

  /** The order only has the customer's id: the name is a nicety, so not finding it is not an error. */
  private loadCustomer(customerId?: string): void {
    this.users
      .read()
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: list => (this.customer = list.find(user => user.id === customerId)?.username ?? this.customer),
        error: () => undefined
      });
  }
}
