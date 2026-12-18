import { ChangeDetectionStrategy, Component, Inject } from '@angular/core';
import {
  MAT_LEGACY_DIALOG_DATA as MAT_DIALOG_DATA,
  MatLegacyDialog as MatDialog,
  MatLegacyDialogRef as MatDialogRef
} from '@angular/material/legacy-dialog';
import { map, Observable } from 'rxjs';

export interface ConfirmData {
  /** A question naming the action: "Inativar produto?" */
  title: string;
  message: string;
  /** The verb on the button, never a bare "Ok": "Inativar", "Excluir". */
  confirmLabel: string;
  /** Red button, for what loses data or access. */
  danger?: boolean;
}

/**
 * Asks before an action and answers true only for an explicit "yes" (Q10). Closing with Esc or a
 * click outside also means no. The old dialog closed with the string "true" on Cancel and with 1 on Ok.
 */
export function confirmAction(dialog: MatDialog, data: ConfirmData): Observable<boolean> {
  return dialog
    .open<ConfirmDialogComponent, ConfirmData, boolean>(ConfirmDialogComponent, {
      width: '480px',
      maxWidth: 'calc(100vw - 32px)',
      data
    })
    .afterClosed()
    .pipe(map(answer => answer === true));
}

@Component({
  selector: 'app-confirm-dialog',
  template: `
    <h2 mat-dialog-title class="title">{{ data.title }}</h2>
    <div mat-dialog-content>
      <p class="message">{{ data.message }}</p>
    </div>
    <div mat-dialog-actions class="actions">
      <!-- focus starts on Cancelar: Enter right after opening must not confirm a destructive action -->
      <button type="button" mat-button cdkFocusInitial (click)="answer(false)">Cancelar</button>
      <button type="button" mat-flat-button [color]="data.danger ? 'warn' : 'primary'" (click)="answer(true)">
        {{ data.confirmLabel }}
      </button>
    </div>
  `,
  styles: [
    `
      .title {
        color: var(--color-text);
        font: var(--text-heading);
      }
      .message {
        margin: 0;
        color: var(--color-text-secondary);
        font: var(--text-body);
      }
      .actions {
        justify-content: flex-end;
        gap: var(--space-2);
      }
    `
  ],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ConfirmDialogComponent {
  constructor(
    private readonly dialogRef: MatDialogRef<ConfirmDialogComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) readonly data: ConfirmData
  ) {}

  answer(confirmed: boolean): void {
    this.dialogRef.close(confirmed);
  }
}
