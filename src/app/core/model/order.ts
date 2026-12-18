export type OrderStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'PAYMENT_FAILED' | 'EXPIRED';

/** One product of an order, with the name and the price it had when the order was placed. */
export interface OrderItem {
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface Order {
  id: string;
  /** Who placed it: only the ADMIN's views of orders need it, and the customer's own orders all have the same. */
  customerId?: string;
  status: OrderStatus;
  items: OrderItem[];
  total: number;
  /** ISO 8601, in UTC. */
  createdAt: string;
}
