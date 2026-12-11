import { PendingActions } from './pending-actions';

describe('PendingActions', () => {
  it('starts an action once per key until it ends', () => {
    const pending = new PendingActions();

    expect(pending.start('p1')).toBeTrue();
    expect(pending.start('p1')).toBeFalse();
    expect(pending.has('p1')).toBeTrue();

    pending.end('p1');
    expect(pending.has('p1')).toBeFalse();
    expect(pending.start('p1')).toBeTrue();
  });

  it('keeps keys apart: one busy row does not block the others', () => {
    const pending = new PendingActions();

    pending.start('p1');

    expect(pending.start('p2')).toBeTrue();
    expect(pending.has('p1')).toBeTrue();
  });
});
