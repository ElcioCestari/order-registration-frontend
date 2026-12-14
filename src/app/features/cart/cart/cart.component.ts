import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Component, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { catchError, forkJoin, map, Observable, of, startWith, Subject, switchMap, takeUntil } from 'rxjs';
import { ORDER_UNITS_MAX } from '../../../core/api/limits';
import { ProductService } from '../../../core/api/product.service';
import { CartLine, CartStore, totalOf, unitsOf } from '../../../core/cart/cart.store';
import { errorReason, toApiError } from '../../../core/http/api-error';
import { Product } from '../../../core/model/product';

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
  host: { tabindex: '-1' }
})
export class CartComponent implements OnInit, OnDestroy {
  readonly UNITS_MAX = ORDER_UNITS_MAX;

  lines: readonly CartLine[] = [];
  checking = false;
  /** Why some product could not be checked; its line stays as it was. */
  checkError?: string;

  /** No longer for sale: the line stays, so the customer knows what happened, but out of the total. */
  private readonly unavailable = new Set<string>();
  /** The price the customer had seen, for the products whose price changed. */
  private readonly oldPrices = new Map<string, number>();

  private readonly retries = new Subject<void>();
  private readonly destroyed = new Subject<void>();

  constructor(
    private readonly cart: CartStore,
    private readonly products: ProductService,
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
    this.cart.setQuantity(line.productId, quantity);
  }

  remove(line: CartLine): void {
    this.cart.remove(line.productId);
    this.announcer.announce(`${line.name} saiu do carrinho`);
    this.host.nativeElement.focus({ preventScroll: true });
  }

  retry(): void {
    this.retries.next();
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
