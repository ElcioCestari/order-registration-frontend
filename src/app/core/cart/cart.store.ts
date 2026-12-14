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

/** The order last sent: its Idempotency-Key and the items it was for, as itemsOf() writes them. */
interface OrderAttempt {
  key: string;
  items: string;
}

interface StoredCart {
  username: string;
  lines: CartLine[];
  attempt?: OrderAttempt;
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
  private attempt?: OrderAttempt;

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

  /**
   * The Idempotency-Key to order these lines with. The same items always get the same key, even after a
   * reload, until the order is known to exist: an attempt whose answer got lost may have created it, and only
   * its key makes the API answer that order instead of placing another. Other items are another order, and
   * the API refuses (422) a key already used for something else.
   */
  orderKey(lines: readonly CartLine[]): string {
    const items = itemsOf(lines);
    if (this.attempt?.items !== items) {
      this.attempt = { key: newKey(), items };
      // stored before the request leaves: the page may be gone when the answer comes
      this.save(this.lines);
    }
    return this.attempt.key;
  }

  /** The order exists: its units leave the cart, and buying the same again will be a new order. */
  ordered(lines: readonly CartLine[]): void {
    this.attempt = undefined;
    const units = new Map(lines.map(({ productId, quantity }) => [productId, quantity]));
    // what was added while the order was on its way stays
    this.save(
      this.lines
        .map(line => ({ ...line, quantity: line.quantity - (units.get(line.productId) ?? 0) }))
        .filter(({ quantity }) => quantity > 0)
    );
  }

  private open(username: string | null): void {
    this.owner = username;
    const stored = username === null ? null : restore(username);
    if (!stored) {
      // signed out, or the cart of someone else
      sessionStorage.removeItem(STORAGE_KEY);
    }
    this.attempt = stored?.attempt;
    this.state$.next(stored?.lines ?? []);
  }

  private save(lines: readonly CartLine[]): void {
    if (this.owner === null) {
      return;
    }
    const stored = { username: this.owner, lines, attempt: this.attempt };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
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

/** What the API compares to tell whether a key is being used for the same order: products and units only. */
function itemsOf(lines: readonly CartLine[]): string {
  return lines
    .map(({ productId, quantity }) => `${productId}=${quantity}`)
    .sort()
    .join('\n');
}

/** 128 random bits. Not crypto.randomUUID(): it is missing from older browsers, and from any page without HTTPS. */
function newKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

/** The user's stored cart; null when there is none, it is someone else's or it cannot be read. */
function restore(username: string): Pick<StoredCart, 'lines' | 'attempt'> | null {
  try {
    const stored: Partial<StoredCart> | null = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    if (stored?.username !== username || !Array.isArray(stored.lines)) {
      return null;
    }
    return { lines: stored.lines.filter(isLine), attempt: isAttempt(stored.attempt) ? stored.attempt : undefined };
  } catch {
    return null;
  }
}

function isAttempt(value: Partial<OrderAttempt> | null | undefined): value is OrderAttempt {
  return typeof value?.key === 'string' && typeof value.items === 'string';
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
