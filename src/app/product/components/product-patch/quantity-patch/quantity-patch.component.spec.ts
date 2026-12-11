import { Inventory } from '../../../../core/model/inventory';
import { MatDialogRef } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { Choice } from '../../../../core/model/choice';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { InventoryService } from '../../../services/inventory.service';
import { QuantityPatchComponent } from './quantity-patch.component';

describe('QuantityPatchComponent submitting once', () => {
  let stockSet: Subject<Inventory>;
  let inventory: jasmine.SpyObj<InventoryService>;
  let dialogRef: jasmine.SpyObj<MatDialogRef<QuantityPatchComponent>>;
  let component: QuantityPatchComponent;

  beforeEach(() => {
    stockSet = new Subject<Inventory>();
    inventory = jasmine.createSpyObj<InventoryService>('InventoryService', { setPhysical: stockSet });
    dialogRef = jasmine.createSpyObj<MatDialogRef<QuantityPatchComponent>>('MatDialogRef', ['close']);
    dialogRef.disableClose = false;
    const snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show', 'showError']);
    component = new QuantityPatchComponent(
      dialogRef,
      { productId: 'p1', name: 'Mouse', physical: 3 },
      inventory,
      snackBar
    );
  });

  it('sends one request on a double click, and the dialog cannot be dismissed meanwhile', () => {
    component.update();
    component.update();

    expect(inventory.setPhysical).toHaveBeenCalledOnceWith('p1', 3);
    // Esc or a click outside would hide a request that is still going to change the stock
    expect(dialogRef.disableClose).toBeTrue();
  });

  it('closes with OK when the stock is saved', () => {
    component.update();
    stockSet.next({} as Inventory);

    expect(dialogRef.close).toHaveBeenCalledOnceWith(Choice.OK);
  });

  it('allows a new attempt, and dismissing, after the request fails', () => {
    component.update();
    stockSet.error({ status: 409 });

    expect(component.saving).toBeFalse();
    expect(dialogRef.disableClose).toBeFalse();
    component.update();
    expect(inventory.setPhysical).toHaveBeenCalledTimes(2);
  });
});
