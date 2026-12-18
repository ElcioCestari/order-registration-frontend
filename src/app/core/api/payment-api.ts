import { toApiError } from '../http/api-error';
import { Payment, PaymentMethod, PaymentStatus } from '../model/payment';
import { parsePrice } from './product-api';

/*
 * The payments API as the backend writes it. A request says only which order and how: the amount is the
 * order's total and the result is the gateway's, neither comes from the screen.
 */

/** PaymentRequestDTO: POST /payments. */
export interface PaymentRequest {
  orderId: string;
  method: PaymentMethod;
}

/** PaymentResponseDTO. An EXPIRED payment has no method: nobody chose one. */
export interface PaymentResponse {
  orderId: string;
  method: PaymentMethod | null;
  amount: string | number;
  status: PaymentStatus;
  createdAt: string;
}

export function toPayment({ orderId, method, amount, status, createdAt }: PaymentResponse): Payment {
  return { orderId, method: method ?? undefined, amount: parsePrice(amount) ?? 0, status, createdAt };
}

/**
 * Whether the payment may exist in spite of the error: there was no answer in time (no status, or 0) or the
 * server failed part way. Not to be sent again blindly: ask for the payment first.
 */
export function mayHaveBeenPaid(error: unknown): boolean {
  const { status } = toApiError(error);
  return !status || status >= 500;
}
