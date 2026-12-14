import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { Category } from '../../../../core/model/category';
import { Product } from '../../../../core/model/product';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { ProductService } from '../../../../core/api/product.service';
import { ProductFormValue } from '../product-form/product-form.component';
import { ProductUpdateComponent } from './product-update.component';

describe('ProductUpdateComponent', () => {
  const stored: Product = {
    id: 'p1',
    name: 'Mouse',
    description: '',
    category: Category.NOT_DEFINED,
    unitPurchaseSale: 89.9,
    status: 'INACTIVE'
  };
  const edited: ProductFormValue = {
    name: 'Mouse sem fio',
    description: 'USB',
    category: Category.ELETRONIC,
    unitPurchasePrice: 50,
    unitPurchaseSale: 99.9,
    initialStock: null
  };
  let reads: Subject<Product>[];
  let updated: Subject<Product>;
  let products: jasmine.SpyObj<ProductService>;
  let router: jasmine.SpyObj<Router>;
  let component: ProductUpdateComponent;

  beforeEach(() => {
    reads = [];
    updated = new Subject<Product>();
    products = jasmine.createSpyObj<ProductService>('ProductService', ['readById', 'update']);
    products.readById.and.callFake(() => {
      reads.push(new Subject<Product>());
      return reads[reads.length - 1];
    });
    products.update.and.returnValue(updated);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    const route = { snapshot: { paramMap: convertToParamMap({ id: 'p1' }) } } as unknown as ActivatedRoute;
    component = new ProductUpdateComponent(
      router,
      products,
      jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show', 'showError']),
      route
    );
    component.ngOnInit();
  });

  it('shows no form until the product arrives: never an empty form that could be saved over it', () => {
    expect(products.readById).toHaveBeenCalledOnceWith('p1');
    expect(component.product).toBeUndefined();
    expect(component.loadError).toBeFalse();

    reads[0].next(stored);

    expect(component.product).toEqual(stored);
  });

  it('shows the error with a retry when the product cannot be loaded (B18)', () => {
    reads[0].error({ status: 404 });

    expect(component.loadError).toBeTrue();
    expect(component.loadErrorReason).toContain('não existe mais');
    expect(component.product).toBeUndefined();

    component.retry();
    expect(component.loadError).toBeFalse();
    reads[1].next(stored);
    expect(component.product).toEqual(stored);
  });

  it('keeps what the form does not edit, such as the id and the status', () => {
    reads[0].next(stored);

    component.update(edited);

    expect(products.update).toHaveBeenCalledOnceWith({
      ...stored,
      name: 'Mouse sem fio',
      description: 'USB',
      category: Category.ELETRONIC,
      unitPurchasePrice: 50,
      unitPurchaseSale: 99.9
    });
  });

  it('saves once however many times it is submitted while pending, and allows a retry after a failure', () => {
    reads[0].next(stored);

    component.update(edited);
    component.update(edited);
    expect(products.update).toHaveBeenCalledTimes(1);

    updated.error({ status: 500 });
    expect(component.saving).toBeFalse();
  });

  it('does not pull the user back to the list when they left while it saved', () => {
    reads[0].next(stored);
    component.update(edited);
    component.ngOnDestroy();
    updated.next(stored);

    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('goes back to the list once saved', () => {
    reads[0].next(stored);
    component.update(edited);
    updated.next(stored);

    expect(router.navigate).toHaveBeenCalledOnceWith(['/admin/products']);
  });
});
