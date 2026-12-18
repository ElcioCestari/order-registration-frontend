import { SimpleChange } from '@angular/core';
import { UntypedFormBuilder } from '@angular/forms';
import { of, Subject } from 'rxjs';
import { CategoryService } from '../../../../core/api/category.service';
import { Category } from '../../../../core/model/category';
import { Product } from '../../../../core/model/product';
import { ProductFormComponent, ProductFormValue } from './product-form.component';

describe('ProductFormComponent', () => {
  let component: ProductFormComponent;
  let emitted: ProductFormValue[];

  const categories = jasmine.createSpyObj<CategoryService>('CategoryService', { read: of(Object.values(Category)) });

  beforeEach(() => {
    component = new ProductFormComponent(new UntypedFormBuilder(), categories);
    emitted = [];
    component.save.subscribe(value => emitted.push(value));
  });

  function fill(values: Partial<Record<keyof ProductFormValue, unknown>>): void {
    component.form.patchValue({ name: 'Mouse', unitPurchaseSale: 89.9, ...values });
  }

  const errorsOf = (field: string) => component.form.get(field)?.errors;

  it('offers the categories the API lists, and the known ones until they arrive', () => {
    expect(component.categories).toEqual([Category.ELETRONIC, Category.NOT_DEFINED]);

    const later = new Subject<Category[]>();
    categories.read.and.returnValue(later);
    const waiting = new ProductFormComponent(new UntypedFormBuilder(), categories);
    expect(waiting.categories).toEqual([Category.ELETRONIC, Category.NOT_DEFINED]);

    later.next(['ELETRONIC', 'NOT_DEFINED', 'FUTURE'] as Category[]);
    expect(waiting.categories.length).toBe(3);
    categories.read.and.returnValue(of(Object.values(Category)));
  });

  describe('validations aligned with the backend (B7)', () => {
    it('takes a filled-in product', () => {
      fill({});

      expect(component.form.valid).toBeTrue();
    });

    it('refuses a name of spaces only', () => {
      fill({ name: '   ' });

      expect(errorsOf('name')).toEqual({ blank: true });
    });

    it('needs a sale price above zero', () => {
      fill({ unitPurchaseSale: 0 });
      expect(errorsOf('unitPurchaseSale')).toEqual(jasmine.objectContaining({ min: jasmine.anything() }));

      fill({ unitPurchaseSale: null });
      expect(errorsOf('unitPurchaseSale')).toEqual({ required: true });
    });

    it('stops prices at R$ 9.999,99, where the API answered 400', () => {
      fill({ unitPurchaseSale: 9999.99, unitPurchasePrice: 9999.99 });
      expect(component.form.valid).toBeTrue();

      fill({ unitPurchaseSale: 10000, unitPurchasePrice: 10000 });
      expect(errorsOf('unitPurchaseSale')).toEqual(jasmine.objectContaining({ max: jasmine.anything() }));
      expect(errorsOf('unitPurchasePrice')).toEqual(jasmine.objectContaining({ max: jasmine.anything() }));
    });

    it('refuses fractions of a cent', () => {
      fill({ unitPurchaseSale: 10.005 });

      expect(errorsOf('unitPurchaseSale')).toEqual({ maxDecimals: { max: 2 } });
    });

    it('takes a whole initial stock up to 1.000.000', () => {
      fill({ initialStock: 1_000_000 });
      expect(component.form.valid).toBeTrue();

      fill({ initialStock: 1.5 });
      expect(errorsOf('initialStock')).toEqual({ integer: true });

      fill({ initialStock: 1_000_001 });
      expect(errorsOf('initialStock')).toEqual(jasmine.objectContaining({ max: jasmine.anything() }));
    });

    it('leaves the cost price and the initial stock optional', () => {
      fill({ unitPurchasePrice: null, initialStock: null });

      expect(component.form.valid).toBeTrue();
    });
  });

  describe('submitting', () => {
    it('emits the values with the name trimmed', () => {
      fill({ name: '  Mouse sem fio ', description: 'USB', initialStock: 3 });

      component.submit();

      expect(emitted).toEqual([
        {
          name: 'Mouse sem fio',
          description: 'USB',
          category: Category.NOT_DEFINED,
          unitPurchasePrice: null,
          unitPurchaseSale: 89.9,
          initialStock: 3
        }
      ]);
    });

    it('does not emit an invalid form, and shows every error at once', () => {
      fill({ name: '' });

      component.submit();

      expect(emitted).toEqual([]);
      expect(component.form.get('name')?.touched).toBeTrue();
    });

    it('does not emit again while the parent is saving (B1)', () => {
      fill({});
      component.saving = true;

      component.submit();

      expect(emitted).toEqual([]);
    });
  });

  describe('editing', () => {
    it('starts from the product', () => {
      const product: Product = {
        id: 'p1',
        name: 'Teclado',
        description: 'ABNT2',
        category: Category.ELETRONIC,
        unitPurchasePrice: 120,
        unitPurchaseSale: 199.9
      };
      component.mode = 'edit';
      component.product = product;

      component.ngOnChanges({ product: new SimpleChange(undefined, product, true) });

      expect(component.form.value).toEqual(
        jasmine.objectContaining({ name: 'Teclado', unitPurchasePrice: 120, unitPurchaseSale: 199.9 })
      );
    });
  });

  it('shows on the field what the API refused, until the field changes (B8)', () => {
    fill({});
    component.fieldErrors = { name: 'nome recusado' };
    component.ngOnChanges({ fieldErrors: new SimpleChange({}, component.fieldErrors, false) });
    expect(errorsOf('name')).toEqual({ server: 'nome recusado' });

    fill({ name: 'Teclado' });
    expect(component.form.valid).toBeTrue();
  });

  it('warns, without blocking, when the sale price is below the cost', () => {
    fill({ unitPurchasePrice: 100, unitPurchaseSale: 90 });
    expect(component.belowCost).toBeTrue();
    expect(component.form.valid).toBeTrue();

    fill({ unitPurchasePrice: 100, unitPurchaseSale: 100 });
    expect(component.belowCost).toBeFalse();

    fill({ unitPurchasePrice: null, unitPurchaseSale: 90 });
    expect(component.belowCost).toBeFalse();
  });
});
