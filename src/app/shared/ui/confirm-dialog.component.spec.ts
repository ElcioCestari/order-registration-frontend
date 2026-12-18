import { MatLegacyDialog as MatDialog, MatLegacyDialogRef as MatDialogRef } from '@angular/material/legacy-dialog';
import { Subject } from 'rxjs';
import { ConfirmData, ConfirmDialogComponent, confirmAction } from './confirm-dialog.component';

describe('ConfirmDialogComponent', () => {
  const data: ConfirmData = {
    title: 'Excluir usuário?',
    message: 'bia não poderá mais entrar.',
    confirmLabel: 'Excluir',
    danger: true
  };

  it('closes with true on confirm and false on cancel (Q10: no more "true" string vs 1)', () => {
    const dialogRef = jasmine.createSpyObj<MatDialogRef<ConfirmDialogComponent, boolean>>('MatDialogRef', ['close']);
    const component = new ConfirmDialogComponent(dialogRef, data);

    component.answer(true);
    component.answer(false);

    expect(dialogRef.close.calls.allArgs()).toEqual([[true], [false]]);
  });

  describe('confirmAction', () => {
    let closed: Subject<boolean | undefined>;
    let dialog: jasmine.SpyObj<MatDialog>;

    beforeEach(() => {
      closed = new Subject<boolean | undefined>();
      dialog = jasmine.createSpyObj<MatDialog>('MatDialog', {
        open: { afterClosed: () => closed } as unknown as MatDialogRef<unknown>
      });
    });

    function answerWith(result: boolean | undefined): boolean[] {
      const answers: boolean[] = [];
      confirmAction(dialog, data).subscribe(answer => answers.push(answer));
      closed.next(result);
      return answers;
    }

    it('passes the texts and fits the dialog on a phone', () => {
      answerWith(true);

      expect(dialog.open).toHaveBeenCalledOnceWith(ConfirmDialogComponent, {
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
        data
      });
    });

    it('answers true only for an explicit yes', () => {
      expect(answerWith(true)).toEqual([true]);
      expect(answerWith(false)).toEqual([false]);
    });

    it('answers false when closed with Esc or a click outside, which give undefined', () => {
      expect(answerWith(undefined)).toEqual([false]);
    });
  });
});
