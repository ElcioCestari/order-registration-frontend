import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Choice } from '../../../../core/model/choice';
import { InventoryService } from '../../../services/inventory.service';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { take } from 'rxjs';

/** What the dialog edits: the units on the shelf of one product. */
export interface QuantityPatchData {
  productId: string;
  name: string;
  physical: number;
}

@Component({
  selector: 'app-quantity-patch',
  templateUrl: './quantity-patch.component.html',
  styleUrls: ['./quantity-patch.component.css']
})
export class QuantityPatchComponent {
  /** True from "salvar" until the request fails (on success the dialog closes). */
  saving = false;

  constructor(
    public dialogRef: MatDialogRef<QuantityPatchComponent>,
    @Inject(MAT_DIALOG_DATA) public data: QuantityPatchData,
    private readonly inventory: InventoryService,
    private readonly snackBar: SnackbarService
  ) {}

  cancel() {
    this.dialogRef.close(Choice.CANCEL);
  }

  update() {
    if (this.saving) {
      return;
    }
    this.saving = true;
    // Esc or a click outside would close the dialog while the stock is still being changed, and the
    // list would not reload to show it
    this.dialogRef.disableClose = true;
    this.inventory
      .setPhysical(this.data.productId, this.data.physical)
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.snackBar.show('Estoque atualizado!');
          this.dialogRef.close(Choice.OK);
        },
        error: err => {
          this.saving = false;
          this.dialogRef.disableClose = false;
          this.snackBar.showError(
            err?.status === 409
              ? 'A quantidade não pode ficar abaixo do que está reservado para pedidos.'
              : 'Algo deu errado!',
            err
          );
        }
      });
  }
}
