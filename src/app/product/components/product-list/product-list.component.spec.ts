import { BreakpointObserver } from '@angular/cdk/layout';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { Choice } from '../../../core/model/choice';
import { Product } from '../../../core/model/product';
import { AuthService } from '../../../core/services/auth.service';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { InventoryService } from '../../services/inventory.service';
import { ProductService } from '../../services/product.service';
import { ProductListComponent } from './product-list.component';

describe('ProductListComponent actions on a row', () => {
  const product = { id: 'p1', name: 'Mouse' } as Product;
  let changed: Subject<Product>;
  let choice: Subject<unknown>;
  let products: jasmine.SpyObj<ProductService>;
  let dialog: jasmine.SpyObj<MatDialog>;
  let component: ProductListComponent;

  beforeEach(() => {
    changed = new Subject<Product>();
    choice = new Subject<unknown>();
    products = jasmine.createSpyObj<ProductService>('ProductService', {
      activate: changed,
      deactivate: changed,
      read: new Subject() // the reload after a change; never answered here
    });
    dialog = jasmine.createSpyObj<MatDialog>('MatDialog', {
      open: { afterClosed: () => choice } as unknown as MatDialogRef<unknown>
    });
    const auth = { isAdmin$: of(true) } as AuthService;
    component = new ProductListComponent(
      jasmine.createSpyObj<Router>('Router', ['navigate']),
      products,
      jasmine.createSpyObj<InventoryService>('InventoryService', ['findByProductIds']),
      jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show', 'showError']),
      dialog,
      jasmine.createSpyObj<BreakpointObserver>('BreakpointObserver', ['observe']),
      auth
    );
  });

  it('reactivates once on a double click', () => {
    component.activate(product);
    component.activate(product);

    expect(products.activate).toHaveBeenCalledTimes(1);
    expect(component.pending.has('p1')).toBeTrue();
  });

  it('frees the row when the request ends, whether it worked or not', () => {
    component.activate(product);
    changed.error({ status: 500 });

    expect(component.pending.has('p1')).toBeFalse();
    component.activate(product);
    expect(products.activate).toHaveBeenCalledTimes(2);
  });

  it('opens a single confirmation on a double click on "inativar", and inactivates once', () => {
    component.deactivate(product);
    component.deactivate(product);
    expect(dialog.open).toHaveBeenCalledTimes(1);

    choice.next(Choice.OK);
    expect(products.deactivate).toHaveBeenCalledOnceWith('p1');
  });

  it('frees the row when the confirmation is cancelled', () => {
    component.deactivate(product);
    choice.next(Choice.CANCEL);

    expect(products.deactivate).not.toHaveBeenCalled();
    expect(component.pending.has('p1')).toBeFalse();
  });
});
