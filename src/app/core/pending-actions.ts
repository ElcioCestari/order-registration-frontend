/**
 * The rows of a list with an action in progress, by id. A row is taken from the click (before any
 * confirmation dialog) until its request ends, so a double click neither opens two dialogs nor sends two
 * requests, while the other rows stay usable.
 */
export class PendingActions {
  private readonly keys = new Set<string>();

  /** Takes the key; false if it is already taken, in which case the caller does nothing. */
  start(key: string): boolean {
    if (this.keys.has(key)) {
      return false;
    }
    this.keys.add(key);
    return true;
  }

  end(key: string): void {
    this.keys.delete(key);
  }

  /** For the template: disables the buttons of a busy row. */
  has(key: string): boolean {
    return this.keys.has(key);
  }
}
