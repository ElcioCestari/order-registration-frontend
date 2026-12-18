import { discardPeriodicTasks, fakeAsync, tick } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { poll } from './poll';

describe('poll', () => {
  const always = () => of(undefined);

  /** A read that answers the next of `answers` each time it is asked. */
  function reading<T>(...answers: T[]): jasmine.Spy<() => Observable<T>> {
    const read: jasmine.Spy<() => Observable<T>> = jasmine
      .createSpy('read')
      .and.callFake(() => of(answers[Math.min(read.calls.count() - 1, answers.length - 1)]));
    return read;
  }

  it('reads at once, emits every answer and stops at the final one', fakeAsync(() => {
    const read = reading('a', 'b', 'done', 'never');
    const seen: string[] = [];
    let completed = false;

    poll(read, answer => answer === 'done', { whenVisible: always }).subscribe({
      next: answer => seen.push(answer),
      complete: () => (completed = true)
    });
    expect(seen).toEqual(['a']);

    tick(2_000);
    expect(seen).toEqual(['a', 'b']);
    tick(3_000);
    expect(seen).toEqual(['a', 'b', 'done']);
    expect(completed).toBeTrue();

    tick(60_000);
    expect(read).toHaveBeenCalledTimes(3);
  }));

  it('waits longer each time and repeats the last wait', fakeAsync(() => {
    const read = reading('a');
    const waits = [10, 20];

    const subscription = poll(read, () => false, { waits, whenVisible: always }).subscribe();
    tick(9);
    expect(read).toHaveBeenCalledTimes(1);
    tick(1);
    expect(read).toHaveBeenCalledTimes(2);
    tick(19);
    expect(read).toHaveBeenCalledTimes(2);
    tick(1);
    expect(read).toHaveBeenCalledTimes(3);
    tick(20);
    expect(read).toHaveBeenCalledTimes(4);
    subscription.unsubscribe();
  }));

  it('gives up, without a final answer, when the waits reach the limit', fakeAsync(() => {
    const read = reading('a');
    let completed = false;

    poll(read, () => false, { waits: [10], limit: 30, whenVisible: always }).subscribe({
      complete: () => (completed = true)
    });
    tick(1_000);

    expect(read).toHaveBeenCalledTimes(4);
    expect(completed).toBeTrue();
  }));

  it('does not ask while the tab is hidden, and asks when it is back', fakeAsync(() => {
    const read = reading('a');
    const visible = new Subject<void>();
    const subscription = poll(read, () => false, { waits: [10], whenVisible: () => visible }).subscribe();

    tick(1_000);
    expect(read).toHaveBeenCalledTimes(1);
    visible.next();
    expect(read).toHaveBeenCalledTimes(2);
    subscription.unsubscribe();
    discardPeriodicTasks();
  }));

  it('stops when unsubscribed', fakeAsync(() => {
    const read = reading('a');
    poll(read, () => false, { waits: [10], whenVisible: always })
      .subscribe()
      .unsubscribe();

    tick(1_000);

    expect(read).toHaveBeenCalledTimes(1);
  }));

  it('passes a failed read on as an error', fakeAsync(() => {
    let failure: unknown;
    const read = jasmine.createSpy('read').and.returnValues(
      of('a'),
      throwError(() => 'boom')
    );

    poll(read, () => false, { waits: [10], whenVisible: always }).subscribe({
      error: err => (failure = err)
    });
    tick(10);

    expect(failure).toBe('boom');
  }));

  it('counts the limit again for each subscriber', fakeAsync(() => {
    const read = reading('a');
    const polling = poll(read, () => false, { waits: [10], limit: 20, whenVisible: always });

    polling.subscribe();
    tick(100);
    expect(read).toHaveBeenCalledTimes(3);
    polling.subscribe();
    tick(100);

    expect(read).toHaveBeenCalledTimes(6);
  }));
});
