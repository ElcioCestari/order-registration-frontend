import { defer, EMPTY, expand, filter, fromEvent, Observable, of, switchMap, take, timer } from 'rxjs';

/** Waits between reads, in ms: soon at first, when a payment is about to be decided, then less often. */
export const POLL_WAITS = [2_000, 3_000, 5_000, 8_000];
/** The wait once POLL_WAITS runs out. */
export const POLL_LAST_WAIT = 15_000;

export interface PollOptions {
  /** Waits before the 2nd, 3rd… read; the last one repeats. */
  waits?: readonly number[];
  /** Stops asking once the waits add up to this (ms), whether or not the answer is final. */
  limit?: number;
  /** Emits once the page is visible; replaceable so a test need not hide the tab. */
  whenVisible?: () => Observable<unknown>;
}

/** Completes at once when the tab is in view; otherwise when it comes back. */
export function whenTabVisible(): Observable<unknown> {
  return document.visibilityState === 'hidden'
    ? fromEvent(document, 'visibilitychange').pipe(
        filter(() => document.visibilityState !== 'hidden'),
        take(1)
      )
    : of(undefined);
}

/**
 * Reads again and again until the answer is final: emits every answer, the final one included, then completes.
 * Also completes, without a final answer, when the waits reach `limit`: the caller says "atualizar" instead
 * of asking for ever. Unsubscribing stops it, so a screen only has to drop its subscription when it is left.
 *
 * It asks one at a time (the next wait starts when the previous answer comes), does not ask while the tab is
 * hidden, and passes a failed read on as an error: whoever called decides whether that ends the tracking.
 */
export function poll<T>(
  read: () => Observable<T>,
  isFinal: (answer: T) => boolean,
  { waits = POLL_WAITS, limit = Infinity, whenVisible = whenTabVisible }: PollOptions = {}
): Observable<T> {
  // per subscription: a second subscriber starts its own count
  return defer(() => {
    let waited = 0;
    return read().pipe(
      expand((answer, index) => {
        if (isFinal(answer)) {
          return EMPTY;
        }
        const wait = waits[index] ?? waits[waits.length - 1] ?? POLL_LAST_WAIT;
        if (waited + wait > limit) {
          return EMPTY;
        }
        waited += wait;
        return timer(wait).pipe(
          switchMap(() => whenVisible()),
          take(1),
          switchMap(() => read())
        );
      })
    );
  });
}
