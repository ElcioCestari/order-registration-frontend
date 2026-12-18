import { toApiError } from '../http/api-error';
import { Order, OrderItem, OrderStatus } from '../model/order';
import { parsePrice } from './product-api';

/*
 * The orders API as the backend writes it. A request says only which products and how many: the customer is
 * who is signed in, and the names, the prices and the total are the server's.
 */

/** OrderRequestDTO: POST /orders. */
export interface OrderRequest {
  items: { productId: string; quantity: number }[];
}

type Amount = string | number;

/** OrderResponseDTO. */
export interface OrderResponse {
  id: string;
  customerId: string;
  status: OrderStatus;
  items: (Omit<OrderItem, 'unitPrice' | 'subtotal'> & { unitPrice: Amount; subtotal: Amount })[];
  total: Amount;
  createdAt: string;
}

export function toOrderRequest(lines: readonly { productId: string; quantity: number }[]): OrderRequest {
  return { items: lines.map(({ productId, quantity }) => ({ productId, quantity })) };
}

export function toOrder({ id, customerId, status, items, total, createdAt }: OrderResponse): Order {
  return {
    id,
    customerId,
    status,
    items: items.map(item => ({
      ...item,
      unitPrice: parsePrice(item.unitPrice) ?? 0,
      subtotal: parsePrice(item.subtotal) ?? 0
    })),
    total: parsePrice(total) ?? 0,
    createdAt
  };
}

const OUT_OF_STOCK = /^Product (\S+) does not have enough stock/;

/**
 * The product that lacked stock, when that is why the order was refused. POST /orders answers 409 for two
 * things, and only the message (OrderService.java) tells them apart. If it ever changes, the 409 is taken for
 * the other one, which is the safe mistake: see mayHaveBeenPlaced.
 */
export function outOfStockProduct(error: unknown): string | undefined {
  const { status, message } = toApiError(error);
  return status === 409 ? message?.match(OUT_OF_STOCK)?.[1] : undefined;
}

/**
 * Whether the order may exist in spite of the error: there was no answer in time (no status, or 0), the
 * server failed part way, or an earlier request with the same key is still running (409).
 */
export function mayHaveBeenPlaced(error: unknown): boolean {
  const { status } = toApiError(error);
  return !status || status >= 500 || (status === 409 && outOfStockProduct(error) === undefined);
}
