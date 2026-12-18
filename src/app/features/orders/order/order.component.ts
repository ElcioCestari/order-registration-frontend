import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, forkJoin, map, of, Subject, takeUntil, throwError } from 'rxjs';
import { OrderService } from '../../../core/api/order.service';
import { PaymentService } from '../../../core/api/payment.service';
import { ProductService } from '../../../core/api/product.service';
import { CartStore } from '../../../core/cart/cart.store';
import { errorReason, toApiError } from '../../../core/http/api-error';
import { Order } from '../../../core/model/order';
import { Payment } from '../../../core/model/payment';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { paymentMethodLabel } from '../../../shared/labels';
import { timelineOf, TimelineStep } from '../order-timeline';

/** One of the customer's orders, as the API has it: the names and the prices are the ones it was placed with. */
@Component({
  selector: 'app-order',
  templateUrl: './order.component.html',
  styleUrls: ['./order.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class OrderComponent implements OnInit, OnDestroy {
  readonly methodLabel = paymentMethodLabel;

  /** Undefined while it loads. */
  order?: Order;
  /** Why it did not load. */
  loadError?: string;
  /** The payment, once it was read: undefined with paymentRead means there is none. */
  payment?: Payment;
  paymentRead = false;
  /** Why the payment did not load: the order is shown anyway. */
  paymentError?: string;
  /** From "Comprar novamente" until the cart has the products. */
  buying = false;
  /** The products "Comprar novamente" could not put in the cart, by name. */
  notAdded: string[] = [];
  /** Some products went to the cart, but not all: the customer chooses what to do next. */
  partlyBought = false;

  // the route is orders/:id, so the id is always there
  private readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  private readonly destroyed = new Subject<void>();

  constructor(
    private readonly orders: OrderService,
    private readonly payments: PaymentService,
    private readonly products: ProductService,
    private readonly cart: CartStore,
    private readonly snackbar: SnackbarService,
    private readonly router: Router,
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

  /** Paid, but the order has not caught up yet: the API finishes it within a couple of minutes. */
  get finalizing(): boolean {
    return this.order?.status === 'PENDING_PAYMENT' && this.payment?.status === 'APPROVED';
  }

  /** What can be bought again: an order that did not end in a purchase. */
  get canBuyAgain(): boolean {
    return (this.order?.status === 'PAYMENT_FAILED' || this.order?.status === 'EXPIRED') && !this.partlyBought;
  }

  load(): void {
    this.loadError = undefined;
    this.orders
      .read(this.id)
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: order => {
          this.order = order;
          this.loadPayment();
        },
        error: err => (this.loadError = errorReason(err, { 404: 'Não encontramos este pedido entre os seus.' }))
      });
  }

  loadPayment(): void {
    this.paymentError = undefined;
    this.payments
      .read(this.id)
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: payment => {
          this.payment = payment;
          this.paymentRead = true;
        },
        error: err => (this.paymentError = errorReason(err))
      });
  }

  /**
   * Puts the order's products in the cart, at today's name and price: it is a new order, with a new key. What is
   * no longer for sale, or does not fit the cart, is told by name instead of being left out silently.
   */
  buyAgain(): void {
    const order = this.order;
    if (!order || this.buying) {
      return;
    }
    this.buying = true;
    forkJoin(
      order.items.map(item =>
        this.products.readFromCatalog(item.productId).pipe(
          map(product => ({ item, product })),
          catchError(err => (toApiError(err).status === 404 ? of({ item, product: undefined }) : throwError(() => err)))
        )
      )
    )
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: found => {
          const notAdded: string[] = [];
          let added = 0;
          for (const { item, product } of found) {
            if (product && this.cart.add(product, item.quantity) === 'added') {
              added++;
            } else {
              notAdded.push(item.productName);
            }
          }
          this.buying = false;
          if (notAdded.length === 0) {
            this.router.navigate(['/cart']);
          } else {
            this.notAdded = notAdded;
            this.partlyBought = added > 0;
          }
        },
        error: err => {
          this.buying = false;
          this.snackbar.showError('Não foi possível colocar os produtos no carrinho', err);
        }
      });
  }
}
