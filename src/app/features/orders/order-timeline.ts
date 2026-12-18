import { OrderStatus } from '../../core/model/order';
import { StatusTone, statusDisplay } from '../../shared/labels';

export interface TimelineStep {
  label: string;
  /** done: it happened; current: where the order is; upcoming: still to come. */
  state: 'done' | 'current' | 'upcoming';
  /** Only the last step of a finished order has one: how it ended. */
  tone?: StatusTone;
}

/**
 * Created → waiting for payment → how it ended. An order that is still waiting shows "Confirmado" as the
 * hoped-for end, not as a fact; one that ended shows what really happened.
 */
export function timelineOf(status: OrderStatus): TimelineStep[] {
  const waiting = status === 'PENDING_PAYMENT';
  const end = statusDisplay('order', waiting ? 'CONFIRMED' : status);
  return [
    { label: 'Pedido criado', state: 'done' },
    { label: statusDisplay('order', 'PENDING_PAYMENT').label, state: waiting ? 'current' : 'done' },
    { label: end.label, state: waiting ? 'upcoming' : 'done', tone: waiting ? undefined : end.tone }
  ];
}
