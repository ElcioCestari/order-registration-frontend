import { Inventory } from '../../../core/model/inventory';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { Product } from '../../../core/model/product';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { InventoryService } from '../../services/inventory.service';
import { ProductService } from '../../services/product.service';
import { ProductCreateComponent } from './product-create.component';

describe('ProductCreateComponent submitting once', () => {
  // Subjects keep each request pending until the test answers it: a slow network on demand
  let saved: Subject<Product>;
  let stockSet: Subject<Inventory>;
  let products: jasmine.SpyObj<ProductService>;
  let inventory: jasmine.SpyObj<InventoryService>;
  let router: jasmine.SpyObj<Router>;
  let component: ProductCreateComponent;

  beforeEach(() => {
    saved = new Subject<Product>();
    stockSet = new Subject<Inventory>();
    products = jasmine.createSpyObj<ProductService>('ProductService', { save: saved });
    inventory = jasmine.createSpyObj<InventoryService>('InventoryService', { setPhysical: stockSet });
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    const snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show', 'showError']);
    component = new ProductCreateComponent(router, products, inventory, snackBar);
  });

  it('sends one request however many times "salvar" is pressed while it is pending', () => {
    component.save();
    component.save();
    component.save();

    expect(products.save).toHaveBeenCalledTimes(1);
    expect(component.saving).toBeTrue();
  });

  it('allows a new attempt after the request fails', () => {
    component.save();
    saved.error({ status: 500 });

    expect(component.saving).toBeFalse();
    component.save();
    expect(products.save).toHaveBeenCalledTimes(2);
  });

  it('stays busy while the initial stock is saved, after the product was created', () => {
    component.initialStock = 5;
    component.save();
    saved.next({ id: 'p1' } as Product);

    component.save();

    expect(products.save).toHaveBeenCalledTimes(1);
    expect(inventory.setPhysical).toHaveBeenCalledOnceWith('p1', 5);
    expect(component.saving).toBeTrue();
  });

  it('never re-enables "salvar" once the product exists, even if the stock fails: it leaves the page', () => {
    component.initialStock = 5;
    component.save();
    saved.next({ id: 'p1' } as Product);
    stockSet.error({ status: 500 });

    // saving again would create a second product
    expect(component.saving).toBeTrue();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/products/list']);
  });
});
