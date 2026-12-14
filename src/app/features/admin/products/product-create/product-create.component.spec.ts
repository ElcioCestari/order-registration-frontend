import { Inventory } from '../../../../core/model/inventory';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { Product } from '../../../../core/model/product';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { InventoryService } from '../inventory.service';
import { ProductService } from '../../../../core/api/product.service';
import { ProductCreateComponent } from './product-create.component';
import { Category } from '../../../../core/model/category';
import { ProductFormValue } from '../product-form/product-form.component';

const form: ProductFormValue = {
  name: 'Mouse',
  description: '',
  category: Category.NOT_DEFINED,
  unitPurchasePrice: null,
  unitPurchaseSale: 89.9,
  initialStock: null
};
const withStock: ProductFormValue = { ...form, initialStock: 5 };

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
    component.save(form);
    component.save(form);
    component.save(form);

    expect(products.save).toHaveBeenCalledTimes(1);
    expect(component.saving).toBeTrue();
  });

  it('allows a new attempt after the request fails', () => {
    component.save(form);
    saved.error({ status: 500 });

    expect(component.saving).toBeFalse();
    component.save(form);
    expect(products.save).toHaveBeenCalledTimes(2);
  });

  it('hands the form the fields the API refused (B8)', () => {
    component.save(form);
    saved.error({ status: 400, error: { errorList: [{ field: 'name', message: 'não deve estar vazio' }] } });

    expect(component.fieldErrors).toEqual({ name: 'não deve estar vazio' });
  });

  it('stays busy while the initial stock is saved, after the product was created', () => {
    component.save(withStock);
    saved.next({ id: 'p1' } as Product);

    component.save(form);

    expect(products.save).toHaveBeenCalledTimes(1);
    expect(inventory.setPhysical).toHaveBeenCalledOnceWith('p1', 5);
    expect(component.saving).toBeTrue();
  });

  it('never re-enables "salvar" once the product exists, even if the stock fails: it leaves the page', () => {
    component.save(withStock);
    saved.next({ id: 'p1' } as Product);
    stockSet.error({ status: 500 });

    // saving again would create a second product
    expect(component.saving).toBeTrue();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/admin/products']);
  });
});

describe('ProductCreateComponent left while saving', () => {
  it('still saves the initial stock and says so, without pulling the user back to the list', () => {
    const saved = new Subject<Product>();
    const stockSet = new Subject<Inventory>();
    const products = jasmine.createSpyObj<ProductService>('ProductService', { save: saved });
    const inventory = jasmine.createSpyObj<InventoryService>('InventoryService', { setPhysical: stockSet });
    const router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    const snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show', 'showError']);
    const component = new ProductCreateComponent(router, products, inventory, snackBar);

    component.save(withStock);
    component.ngOnDestroy();
    saved.next({ id: 'p1' } as Product);
    stockSet.next({} as Inventory);

    // cancelling the first request on leaving would have left the product without its stock
    expect(inventory.setPhysical).toHaveBeenCalledOnceWith('p1', 5);
    expect(snackBar.show).toHaveBeenCalledOnceWith('Produto salvo!');
    expect(router.navigate).not.toHaveBeenCalled();
  });
});

describe('ProductCreateComponent saving', () => {
  it('sends only the product fields: the initial stock goes to the inventory afterwards', () => {
    const products = jasmine.createSpyObj<ProductService>('ProductService', { save: new Subject<Product>() });
    const component = new ProductCreateComponent(
      jasmine.createSpyObj<Router>('Router', ['navigate']),
      products,
      jasmine.createSpyObj<InventoryService>('InventoryService', ['setPhysical']),
      jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show', 'showError'])
    );

    component.save({ ...withStock, unitPurchasePrice: 50 });

    expect(products.save).toHaveBeenCalledOnceWith({
      name: 'Mouse',
      description: '',
      category: Category.NOT_DEFINED,
      unitPurchasePrice: 50,
      unitPurchaseSale: 89.9
    });
  });
});
