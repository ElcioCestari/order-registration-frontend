import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Component, ElementRef, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, forkJoin, map, Observable, of, startWith, Subject, switchMap, takeUntil } from 'rxjs';
import { ORDER_UNITS_MAX } from '../../../core/api/limits';
import { mayHaveBeenPlaced, outOfStockProduct } from '../../../core/api/order-api';
import { OrderService } from '../../../core/api/order.service';
import { ProductService } from '../../../core/api/product.service';
import { CartLine, CartStore, totalOf, unitsOf } from '../../../core/cart/cart.store';
import { errorMessage, errorReason, toApiError } from '../../../core/http/api-error';
import { Order } from '../../../core/model/order';
import { Product } from '../../../core/model/product';
import { SnackbarService } from '../../../core/services/snackbar.service';

/** What the catalog says now of a product in the cart. */
interface Check {
  productId: string;
  product?: Product;
  error?: unknown;
}

/**
 * What the customer is about to order. The cart shows at once from the browser's copy, and every product is
 * checked against the catalog meanwhile: the copy may be hours old, and since then a price may have changed
 * or a product may have left the store. The total is an estimate even so: the API decides it on the order.
 */
@Component({
  selector: 'app-cart',
  templateUrl: './cart.component.html',
  styleUrls: ['./cart.component.css'],
  // takes the focus when the button that had it leaves the screen with its product
  host: { tabindex: '-1' },
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class CartComponent implements OnInit, OnDestroy {
  readonly UNITS_MAX = ORDER_UNITS_MAX;

  lines: readonly CartLine[] = [];
  checking = false;
  /** Why some product could not be checked; its line stays as it was. */
  checkError?: string;
  /** From "Fazer pedido" until the order is refused or left in doubt (otherwise the page is left). */
  placing = false;
  /** Why the last order was not placed, or is not known to be. */
  orderError?: string;

  /** No longer for sale: the line stays, so the customer knows what happened, but out of the total. */
  private readonly unavailable = new Set<string>();
  /** The price the customer had seen, for the products whose price changed. */
  private readonly oldPrices = new Map<string, number>();

  private readonly retries = new Subject<void>();
  private readonly destroyed = new Subject<void>();
  /** The page was left with the order on its way: it goes on, and a message tells how it ended. */
  private left = false;

  constructor(
    private readonly cart: CartStore,
    private readonly products: ProductService,
    private readonly orders: OrderService,
    private readonly router: Router,
    private readonly snackBar: SnackbarService,
    private readonly announcer: LiveAnnouncer,
    private readonly host: ElementRef<HTMLElement>
  ) {}

  ngOnInit(): void {
    this.cart.lines$.pipe(takeUntil(this.destroyed)).subscribe(lines => (this.lines = lines));
    this.retries
      .pipe(
        startWith(undefined),
        switchMap(() => this.check()),
        takeUntil(this.destroyed)
      )
      .subscribe(checks => this.apply(checks));
  }

  ngOnDestroy(): void {
    this.left = true;
    this.destroyed.next();
    this.destroyed.complete();
  }

  /** What can be ordered. */
  get available(): readonly CartLine[] {
    return this.lines.filter(line => !this.isUnavailable(line));
  }

  get units(): number {
    return unitsOf(this.available);
  }

  get total(): number {
    return totalOf(this.available);
  }

  get hasUnavailable(): boolean {
    return this.available.length < this.lines.length;
  }

  isUnavailable(line: CartLine): boolean {
    return this.unavailable.has(line.productId);
  }

  subtotal(line: CartLine): number {
    return totalOf([line]);
  }

  oldPrice(line: CartLine): number | undefined {
    return this.oldPrices.get(line.productId);
  }

  byProduct(_index: number, line: CartLine): string {
    return line.productId;
  }

  setQuantity(line: CartLine, quantity: number): void {
    this.orderError = undefined;
    this.cart.setQuantity(line.productId, quantity);
  }

  remove(line: CartLine): void {
    this.orderError = undefined;
    this.cart.remove(line.productId);
    this.announcer.announce(`${line.name} saiu do carrinho`);
    this.host.nativeElement.focus({ preventScroll: true });
  }

  retry(): void {
    this.retries.next();
  }

  order(): void {
    const lines = this.available;
    if (this.placing || lines.length === 0) {
      return;
    }
    this.placing = true;
    this.orderError = undefined;
    // not cancelled on leaving: the API may already have the order, and the cart has to know
    this.orders.place(lines, this.cart.orderKey(lines)).subscribe({
      next: order => this.placed(order, lines),
      error: err => this.notPlaced(err)
    });
  }

  private placed(order: Order, lines: readonly CartLine[]): void {
    if (this.left) {
      this.cart.ordered(lines);
      this.snackBar.show('Pedido feito! Os produtos estão reservados, à espera do pagamento.');
      return;
    }
    // emptied only after the page changes, or it would say "Seu carrinho está vazio" for a moment
    // straight to the payment: the order only waits 15 minutes for it
    this.router.navigate(['/orders', order.id, 'payment']).finally(() => this.cart.ordered(lines));
  }

  private notPlaced(error: unknown): void {
    this.placing = false;
    const { status } = toApiError(error);
    if (status === 401 || status === 403) {
      // the interceptor already told the user
      return;
    }
    this.orderError = this.whyNotPlaced(error);
    if (this.left) {
      this.snackBar.show(this.orderError, false);
    } else if (status === 400) {
      // most likely a product left the catalog since the last check: another one finds out which
      this.retry();
    }
  }

  private whyNotPlaced(error: unknown): string {
    if (mayHaveBeenPlaced(error)) {
      return (
        'Não conseguimos confirmar o seu pedido, mas ele pode ter sido feito. Tente de novo sem mudar o ' +
        'carrinho: se o pedido já existir, outro não será criado.'
      );
    }
    const missing = outOfStockProduct(error);
    if (missing) {
      const name = this.lines.find(({ productId }) => productId === missing)?.name ?? 'um dos produtos';
      return `Não há estoque suficiente de ${name}. Diminua a quantidade ou remova o produto.`;
    }
    return errorMessage('O pedido não foi feito', error, {
      400: 'Um dos produtos pode ter saído do catálogo. Confira o carrinho.'
    });
  }

  private check(): Observable<Check[]> {
    this.checking = this.lines.length > 0;
    // forkJoin of nothing completes without a value, which leaves an empty cart alone. Each error becomes a
    // value: a product that left the store must not hide the answers for the others
    return forkJoin(
      this.lines.map(({ productId }) =>
        this.products.readFromCatalog(productId).pipe(
          map((product): Check => ({ productId, product })),
          catchError(error => of<Check>({ productId, error }))
        )
      )
    );
  }

  private apply(checks: Check[]): void {
    this.checking = false;
    this.checkError = undefined;
    for (const { productId, product, error } of checks) {
      if (product) {
        this.unavailable.delete(productId);
        this.keepOldPrice(product);
        this.cart.refresh(product);
      } else if (toApiError(error).status === 404) {
        // the catalog answers 404 for inactive products too
        this.unavailable.add(productId);
      } else {
        this.checkError = errorReason(error);
      }
    }
  }

  private keepOldPrice({ id, unitPurchaseSale }: Product): void {
    const line = this.lines.find(({ productId }) => productId === id);
    if (line && line.unitPrice !== unitPurchaseSale) {
      this.oldPrices.set(id, line.unitPrice);
    }
  }
}
