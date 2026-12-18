import { Injectable } from '@angular/core';
import { MatLegacySnackBar as MatSnackBar } from '@angular/material/legacy-snack-bar';
import { errorMessage, ReasonsByStatus, toApiError } from '../http/api-error';

@Injectable({
  providedIn: 'root'
})
export class SnackbarService {
  constructor(private readonly snackBar: MatSnackBar) {}

  public show(msg: string, success = true) {
    this.snackBar.open(msg, `X`, {
      panelClass: success ? ['snackBar'] : ['snackBarError'],
      // an error says what failed and why: more to read, and worth reading
      duration: success ? 3000 : 6000,
      horizontalPosition: 'right',
      verticalPosition: 'top'
    });
  }

  /**
   * Shows what failed (`context`, no final period) and why, from the error's status; `byStatus` replaces
   * the reason where this request has a better one. Silent for 401/403: the auth interceptor already told
   * the user about those, and a message here would replace the more useful one.
   */
  public showError(context: string, error: unknown, byStatus?: ReasonsByStatus) {
    const { status } = toApiError(error);
    if (status === 401 || status === 403) {
      return;
    }
    this.show(errorMessage(context, error, byStatus), false);
  }
}
