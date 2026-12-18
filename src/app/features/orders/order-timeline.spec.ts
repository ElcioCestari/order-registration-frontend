import { timelineOf } from './order-timeline';

describe('timelineOf', () => {
  const summary = (status: Parameters<typeof timelineOf>[0]) =>
    timelineOf(status).map(({ label, state }) => `${label}: ${state}`);

  it('stops at the payment while the order waits for it, with the confirmation still to come', () => {
    expect(summary('PENDING_PAYMENT')).toEqual([
      'Pedido criado: done',
      'Aguardando pagamento: current',
      'Confirmado: upcoming'
    ]);
  });

  it('ends in the way the order ended', () => {
    expect(summary('CONFIRMED')[2]).toBe('Confirmado: done');
    expect(summary('PAYMENT_FAILED')[2]).toBe('Pagamento recusado: done');
    expect(summary('EXPIRED')[2]).toBe('Expirado: done');
    expect(timelineOf('PAYMENT_FAILED')[2].tone).toBe('error');
    expect(timelineOf('PENDING_PAYMENT')[2].tone).toBeUndefined();
  });
});
