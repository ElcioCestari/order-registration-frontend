import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { map, Observable, Subject, Subscription, switchMap, takeUntil } from 'rxjs';
import { mayHaveBeenPaid } from '../../../core/api/payment-api';
import { OrderService } from '../../../core/api/order.service';
import { PaymentService } from '../../../core/api/payment.service';
import { errorMessage, errorReason, toApiError } from '../../../core/http/api-error';
import { poll } from '../../../core/http/poll';
import { Order } from '../../../core/model/order';
import { Payment, PaymentMethod } from '../../../core/model/payment';
import { paymentMethodLabel } from '../../../shared/labels';

/** How long to follow a payment that has been recorded: the API rejects one the gateway left unanswered after 5 minutes. */
const FOLLOW_LIMIT = 7 * 60_000;

/** The order and its payment, read together: either may be ahead of the other for a moment. */
interface Snapshot {
  order: Order;
  payment?: Payment;
}

/** What the screen shows, from the order first and the payment second. */
export type PaymentStep = 'choose' | 'processing' | 'finalizing' | 'approved' | 'rejected' | 'expired';

/**
 * Pays an order. The customer only chooses how: the amount is the order's, and the result is the gateway's.
 * When the answer to the payment is lost, the payment is read before anything is sent again; once there is a
 * payment, the order is followed until it leaves PENDING_PAYMENT (the order is the truth, the payment a detail).
 */
@Component({
  selector: 'app-payment',
  templateUrl: './payment.component.html',
  styleUrls: ['./payment.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class PaymentComponent implements OnInit, OnDestroy {
  readonly methods: readonly PaymentMethod[] = ['PIX', 'CREDIT_CARD', 'DEBIT_CARD'];
  readonly methodLabel = paymentMethodLabel;

  /** Undefined while it loads. */
  order?: Order;
  payment?: Payment;
  /** Why the order did not load. */
  loadError?: string;
  method?: PaymentMethod;
  /** From "Pagar" until the answer, or until it is known not to come. */
  paying = false;
  /** Why the payment was not made, or is not known to be. */
  payError?: string;
  /** What the screen found out on its own, e.g. that the payment was already there. */
  notice?: string;
  /** The payment was followed as long as it is worth, and the order is still waiting. */
  stalled = false;

  // the route is orders/:id/payment, so the id is always there
  readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  private following?: Subscription;
  private readonly destroyed = new Subject<void>();

  constructor(
    private readonly orders: OrderService,
    private readonly payments: PaymentService,
    private readonly route: ActivatedRoute,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.destroyed.next();
    this.destroyed.complete();
  }

  get step(): PaymentStep | undefined {
    const { order, payment } = this;
    if (!order) {
      return undefined;
    }
    switch (order.status) {
      case 'CONFIRMED':
        return 'approved';
      case 'PAYMENT_FAILED':
        return 'rejected';
      case 'EXPIRED':
        return 'expired';
    }
    if (!payment) {
      return 'choose';
    }
    return payment.status === 'PROCESSING' ? 'processing' : 'finalizing';
  }

  load(): void {
    this.loadError = undefined;
    this.following?.unsubscribe();
    this.snapshot()
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: ({ order, payment }) => {
          if (order.status !== 'PENDING_PAYMENT') {
            // nothing to pay: the order's own page says what became of it
            this.router.navigate(['/orders', this.id], { replaceUrl: true });
            return;
          }
          this.show(order, payment);
          if (payment) {
            this.follow();
          }
        },
        error: err => (this.loadError = errorReason(err, { 404: 'Não encontramos este pedido entre os seus.' }))
      });
  }

  choose(method: PaymentMethod): void {
    this.method = method;
    this.payError = undefined;
  }

  pay(): void {
    if (!this.method || this.paying || this.step !== 'choose') {
      return;
    }
    this.paying = true;
    this.payError = undefined;
    this.notice = undefined;
    this.payments
      .pay(this.id, this.method)
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: payment => this.paid(payment),
        error: err => this.notPaid(err)
      });
  }

  /** Reads the order again and goes on following it. */
  follow(): void {
    this.following?.unsubscribe();
    this.stalled = false;
    this.following = poll(
      () => this.snapshot(),
      ({ order }) => order.status !== 'PENDING_PAYMENT',
      { limit: FOLLOW_LIMIT }
    )
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: ({ order, payment }) => this.show(order, payment),
        complete: () => (this.stalled = this.order?.status === 'PENDING_PAYMENT'),
        // the payment is recorded whatever happens here: the customer can ask again
        error: () => (this.stalled = true)
      });
  }

  private paid(payment: Payment): void {
    this.paying = false;
    this.payment = payment;
    // the API finishes the order before it answers, so this is usually final on the first read
    this.follow();
  }

  private notPaid(error: unknown): void {
    this.paying = false;
    const { status } = toApiError(error);
    if (status === 401 || status === 403) {
      // the interceptor already told the user
      return;
    }
    if (status === 404) {
      // the order is not shown any more: the error only appears where there is no order
      this.order = undefined;
      this.loadError = errorReason(error, { 404: 'Não encontramos este pedido entre os seus.' });
    } else if (status === 409) {
      // not waiting for payment any more, already paid, expired or decided meanwhile: what is true is on the API
      this.notice = 'Este pedido já não aguardava um pagamento. Mostramos como ele está agora.';
      this.reconcile();
    } else if (mayHaveBeenPaid(error)) {
      this.reconcile();
    } else {
      this.payError = errorMessage('O pagamento não foi feito', error);
    }
  }

  /** Not sure what happened to the payment: reads it, and sends nothing again unless there is none. */
  private reconcile(): void {
    this.paying = true;
    this.snapshot()
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: ({ order, payment }) => {
          this.paying = false;
          this.show(order, payment);
          if (order.status === 'PENDING_PAYMENT' && payment) {
            this.follow();
          } else if (order.status === 'PENDING_PAYMENT') {
            this.notice = undefined;
            this.payError = 'Não conseguimos confirmar o pagamento, e nenhum foi registrado. Você pode tentar de novo.';
          }
        },
        error: () => {
          this.paying = false;
          this.payError =
            'Não conseguimos confirmar o pagamento, mas ele pode ter sido feito. Atualize a página para ver o pedido.';
        }
      });
  }

  private show(order: Order, payment?: Payment): void {
    this.order = order;
    this.payment = payment;
  }

  private snapshot(): Observable<Snapshot> {
    return this.orders
      .read(this.id)
      .pipe(switchMap(order => this.payments.read(this.id).pipe(map((payment): Snapshot => ({ order, payment })))));
  }
}
