import { Component, Inject, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { InventoryService } from '../inventory.service';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { Subject, take, takeUntil } from 'rxjs';
import { STOCK_MAX } from '../../../../core/api/limits';

/** Which product's stock the dialog edits; the current numbers are read when it opens. */
export interface QuantityPatchData {
  productId: string;
  name: string;
}

@Component({
  selector: 'app-quantity-patch',
  templateUrl: './quantity-patch.component.html',
  styleUrls: ['./quantity-patch.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class QuantityPatchComponent implements OnInit, OnDestroy {
  /** Units on the shelf, as the API has them when the dialog opens; undefined until then. */
  physical?: number;
  /** Units held for orders: the shelf cannot go below this (the API answers 409). */
  reserved = 0;
  readonly STOCK_MAX = STOCK_MAX;
  /** The current stock could not be read: nothing to start from, so no saving. */
  loadError = false;
  /** True from "salvar" until the request fails (on success the dialog closes). */
  saving = false;
  private readonly destroyed = new Subject<void>();

  constructor(
    public dialogRef: MatDialogRef<QuantityPatchComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: QuantityPatchData,
    private readonly inventory: InventoryService,
    private readonly snackBar: SnackbarService
  ) {}

  /**
   * Reads the stock now instead of taking it from the list, which may show another page's numbers or none
   * at all: a dialog that opened with 0 and was saved without a look would wipe the real stock.
   */
  ngOnInit(): void {
    this.inventory
      .findByProductId(this.data.productId)
      // closed before the answer: give the read up, or its failure would be announced over the list
      .pipe(take(1), takeUntil(this.destroyed))
      .subscribe({
        next: stock => {
          this.physical = stock.physical;
          this.reserved = stock.reserved;
        },
        error: err => {
          this.loadError = true;
          this.snackBar.showError('Não foi possível ler o estoque atual', err);
        }
      });
  }

  ngOnDestroy(): void {
    this.destroyed.next();
    this.destroyed.complete();
  }

  get canSave(): boolean {
    return this.physical !== undefined && !this.saving;
  }

  cancel() {
    this.dialogRef.close(false);
  }

  update() {
    const physical = this.physical;
    if (physical === undefined || this.saving) {
      return;
    }
    this.saving = true;
    // Esc or a click outside would close the dialog while the stock is still being changed, and the
    // list would not reload to show it
    this.dialogRef.disableClose = true;
    this.inventory
      .setPhysical(this.data.productId, physical)
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.snackBar.show('Estoque atualizado!');
          this.dialogRef.close(true);
        },
        error: err => {
          this.saving = false;
          this.dialogRef.disableClose = false;
          this.snackBar.showError('Não foi possível atualizar o estoque', err, {
            409: 'A quantidade não pode ficar abaixo do que está reservado para pedidos.'
          });
        }
      });
  }
}
