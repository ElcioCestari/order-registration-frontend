import { MatDialogRef } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { Choice } from '../../../../core/model/choice';
import { Inventory } from '../../../../core/model/inventory';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { InventoryService } from '../../../services/inventory.service';
import { QuantityPatchComponent } from './quantity-patch.component';

describe('QuantityPatchComponent', () => {
  let current: Subject<Inventory>;
  let stockSet: Subject<Inventory>;
  let inventory: jasmine.SpyObj<InventoryService>;
  let dialogRef: jasmine.SpyObj<MatDialogRef<QuantityPatchComponent>>;
  let snackBar: jasmine.SpyObj<SnackbarService>;
  let component: QuantityPatchComponent;

  beforeEach(() => {
    current = new Subject<Inventory>();
    stockSet = new Subject<Inventory>();
    inventory = jasmine.createSpyObj<InventoryService>('InventoryService', {
      findByProductId: current,
      setPhysical: stockSet
    });
    dialogRef = jasmine.createSpyObj<MatDialogRef<QuantityPatchComponent>>('MatDialogRef', ['close']);
    dialogRef.disableClose = false;
    snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show', 'showError']);
    component = new QuantityPatchComponent(dialogRef, { productId: 'p1', name: 'Mouse' }, inventory, snackBar);
  });

  describe('reading the current stock', () => {
    it('asks the API for this product when it opens, and cannot save before the answer', () => {
      component.ngOnInit();

      expect(inventory.findByProductId).toHaveBeenCalledOnceWith('p1');
      expect(component.physical).toBeUndefined();
      expect(component.canSave).toBeFalse();
    });

    it('starts from the units on the shelf as the API has them now', () => {
      component.ngOnInit();
      current.next({ productId: 'p1', physical: 7, reserved: 2, available: 5 });

      expect(component.physical).toBe(7);
      expect(component.reserved).toBe(2);
      expect(component.canSave).toBeTrue();
    });

    it('never offers 0 as a starting point when the stock cannot be read', () => {
      component.ngOnInit();
      current.error({ status: 500 });

      // saving a value typed over a guess could wipe the real stock
      expect(component.physical).toBeUndefined();
      expect(component.loadError).toBeTrue();
      expect(component.canSave).toBeFalse();
      component.update();
      expect(inventory.setPhysical).not.toHaveBeenCalled();
    });
  });

  describe('submitting once', () => {
    beforeEach(() => {
      component.ngOnInit();
      current.next({ productId: 'p1', physical: 3, reserved: 0, available: 3 });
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
});
