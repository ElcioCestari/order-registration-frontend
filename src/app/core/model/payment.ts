export type PaymentMethod = 'PIX' | 'CREDIT_CARD' | 'DEBIT_CARD';
export type PaymentStatus = 'PROCESSING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';

/** The one payment of an order. */
export interface Payment {
  orderId: string;
  method?: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  /** ISO 8601, in UTC. */
  createdAt: string;
}
