import { Injectable } from '@angular/core';
import { BehaviorSubject, distinctUntilChanged, map, Observable } from 'rxjs';
import { ORDER_PRODUCTS_MAX, ORDER_UNITS_MAX } from '../api/limits';
import { Product } from '../model/product';
import { Role } from '../model/role';
import { AuthService } from '../services/auth.service';

/**
 * A product in the cart. The name and the price are a copy, only to show: the order sends the id and the
 * quantity, and the API takes the rest from the catalog.
 */
export interface CartLine {
  readonly productId: string;
  readonly name: string;
  readonly unitPrice: number;
  readonly quantity: number;
}

/** What add() did. It never adds a part: it is all of it or nothing. */
export type AddResult = 'added' | 'too-many-products' | 'too-many-units';

interface StoredCart {
  username: string;
  lines: CartLine[];
}

const STORAGE_KEY = 'cart';

/**
 * The customer's cart. It only exists in the browser: the API knows orders, not carts. Kept in
 * sessionStorage, like the session, with the name of its owner: a reload brings it back, the logout erases
 * it, and it is never shown to someone else who signs in on the same tab.
 */
@Injectable({
  providedIn: 'root'
})
export class CartStore {
  private readonly state$ = new BehaviorSubject<readonly CartLine[]>([]);
  /** Null without a customer signed in: then the cart is empty and takes nothing. */
  private owner: string | null = null;

  readonly lines$: Observable<readonly CartLine[]> = this.state$.asObservable();
  /** Units, not lines: three of the same product count three. */
  readonly units$: Observable<number> = this.state$.pipe(map(unitsOf));

  constructor(auth: AuthService) {
    auth.current$
      .pipe(
        map(session => (session?.authorities.includes(Role.CUSTOMER) ? session.username : null)),
        // the session is also renewed for the same user, after a password change
        distinctUntilChanged()
      )
      .subscribe(username => this.open(username));
  }

  get lines(): readonly CartLine[] {
    return this.state$.value;
  }

  /** Adds to what the cart already has of the product. */
  add(product: Product, quantity = 1): AddResult {
    const line = this.lines.find(({ productId }) => productId === product.id);
    if (!line && this.lines.length >= ORDER_PRODUCTS_MAX) {
      return 'too-many-products';
    }
    const total = (line?.quantity ?? 0) + quantity;
    if (total > ORDER_UNITS_MAX) {
      return 'too-many-units';
    }
    const updated = { productId: product.id, name: product.name, unitPrice: product.unitPurchaseSale, quantity: total };
    this.save(line ? this.lines.map(other => (other === line ? updated : other)) : [...this.lines, updated]);
    return 'added';
  }

  /** Ignores what an order could not have, such as 0 or 1.5: to take the product out there is remove(). */
  setQuantity(productId: string, quantity: number): void {
    if (isQuantity(quantity)) {
      this.save(this.lines.map(line => (line.productId === productId ? { ...line, quantity } : line)));
    }
  }

  remove(productId: string): void {
    this.save(this.lines.filter(line => line.productId !== productId));
  }

  /** Takes the product's current name and price. Nothing happens if it left the cart meanwhile. */
  refresh({ id, name, unitPurchaseSale }: Product): void {
    this.save(this.lines.map(line => (line.productId === id ? { ...line, name, unitPrice: unitPurchaseSale } : line)));
  }

  private open(username: string | null): void {
    this.owner = username;
    const lines = username === null ? null : restore(username);
    if (!lines) {
      // signed out, or the cart of someone else
      sessionStorage.removeItem(STORAGE_KEY);
    }
    this.state$.next(lines ?? []);
  }

  private save(lines: readonly CartLine[]): void {
    if (this.owner === null) {
      return;
    }
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ username: this.owner, lines }));
    this.state$.next(lines);
  }
}

export function unitsOf(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

/** Added up in whole cents: in decimals, 0.1 + 0.2 is 0.30000000000000004. */
export function totalOf(lines: readonly CartLine[]): number {
  return lines.reduce((cents, line) => cents + Math.round(line.unitPrice * 100) * line.quantity, 0) / 100;
}

/** The user's stored cart; null when there is none, it is someone else's or it cannot be read. */
function restore(username: string): CartLine[] | null {
  try {
    const stored: Partial<StoredCart> | null = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    return stored?.username === username && Array.isArray(stored.lines) ? stored.lines.filter(isLine) : null;
  } catch {
    return null;
  }
}

function isQuantity(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= ORDER_UNITS_MAX;
}

/** The storage can hold anything: edited by hand, or written by another version of the app. */
function isLine(value: Partial<CartLine> | null): value is CartLine {
  return (
    typeof value?.productId === 'string' &&
    typeof value.name === 'string' &&
    typeof value.unitPrice === 'number' &&
    isQuantity(value.quantity)
  );
}
