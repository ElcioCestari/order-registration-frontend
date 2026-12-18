import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { MatLegacyDialog as MatDialog, MatLegacyDialogRef as MatDialogRef } from '@angular/material/legacy-dialog';
import { Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { Inventory } from '../../../../core/model/inventory';
import { Page } from '../../../../core/model/page';
import { Product } from '../../../../core/model/product';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { InventoryService } from '../inventory.service';
import { ProductService } from '../../../../core/api/product.service';
import { ProductListComponent } from './product-list.component';

/** A page of the API with the given products. */
function page(products: Product[], number: number, totalElements = 30): Page<Product> {
  return {
    content: products,
    totalElements,
    totalPages: Math.ceil(totalElements / 10),
    number,
    size: 10,
    first: number === 0,
    last: false,
    empty: products.length === 0
  };
}

function stockOf(productId: string, available: number): Inventory {
  return { productId, physical: available, reserved: 0, available };
}

describe('ProductListComponent', () => {
  const product = { id: 'p1', name: 'Mouse' } as Product;
  // every request gets its own Subject, so the test decides when (and in which order) each one answers
  let reads: Subject<Page<Product>>[];
  let stocks: Subject<Inventory[]>[];
  let changed: Subject<Product>;
  let choice: Subject<unknown>;
  let products: jasmine.SpyObj<ProductService>;
  let inventory: jasmine.SpyObj<InventoryService>;
  let dialog: jasmine.SpyObj<MatDialog>;
  let snackBar: jasmine.SpyObj<SnackbarService>;
  let component: ProductListComponent;

  beforeEach(() => {
    reads = [];
    stocks = [];
    changed = new Subject<Product>();
    choice = new Subject<unknown>();
    products = jasmine.createSpyObj<ProductService>('ProductService', ['activate', 'deactivate', 'read']);
    products.activate.and.returnValue(changed);
    products.deactivate.and.returnValue(changed);
    products.read.and.callFake(() => {
      reads.push(new Subject<Page<Product>>());
      return reads[reads.length - 1];
    });
    inventory = jasmine.createSpyObj<InventoryService>('InventoryService', ['findByProductIds']);
    inventory.findByProductIds.and.callFake(() => {
      stocks.push(new Subject<Inventory[]>());
      return stocks[stocks.length - 1];
    });
    dialog = jasmine.createSpyObj<MatDialog>('MatDialog', {
      open: { afterClosed: () => choice } as unknown as MatDialogRef<unknown>,
      closeAll: undefined
    });
    snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show', 'showError']);
    const responsive = jasmine.createSpyObj<BreakpointObserver>('BreakpointObserver', {
      observe: of({ matches: false } as BreakpointState)
    });
    component = new ProductListComponent(
      jasmine.createSpyObj<Router>('Router', ['navigate']),
      products,
      inventory,
      snackBar,
      dialog,
      responsive
    );
  });

  afterEach(() => component.ngOnDestroy());

  it('closes its dialogs when the page is left, so none stays open over the login', () => {
    component.ngOnDestroy();

    expect(dialog.closeAll).toHaveBeenCalled();
  });

  describe('paging', () => {
    const page1 = [{ id: 'a', name: 'A' } as Product];
    const page2 = [{ id: 'b', name: 'B' } as Product];
    const page3 = [{ id: 'c', name: 'C' } as Product];

    beforeEach(() => {
      component.ngOnInit();
      reads[0].next(page(page1, 0));
      stocks[0].next([stockOf('a', 1)]);
    });

    it('shows the page and its stock once both arrive', () => {
      expect(component.list.data).toEqual(page1);
      expect(component.pageIndex).toBe(0);
      expect(component.stock.get('a')?.available).toBe(1);
    });

    it('shows the last page asked for when an older answer arrives late (B3)', () => {
      component.pageNavigations({ pageIndex: 1, pageSize: 10, length: 30 });
      component.pageNavigations({ pageIndex: 2, pageSize: 10, length: 30 });

      // page 2 was given up when page 3 was asked for: switchMap unsubscribed from it
      expect(reads[1].observed).toBeFalse();
      reads[2].next(page(page3, 2));
      stocks[1].next([stockOf('c', 3)]);
      reads[1].next(page(page2, 1)); // late answer, nobody listens

      expect(component.list.data).toEqual(page3);
      expect(component.pageIndex).toBe(2);
      expect(component.stock.get('c')?.available).toBe(3);
    });

    it('never shows the stock of another page next to the products (B3)', () => {
      component.pageNavigations({ pageIndex: 1, pageSize: 10, length: 30 });
      reads[1].next(page(page2, 1));
      // page 2's stock is still on its way when page 3 is asked for
      component.pageNavigations({ pageIndex: 2, pageSize: 10, length: 30 });

      expect(stocks[1].observed).toBeFalse();
      expect(component.list.data).toEqual(page1);
      expect(component.stock.get('a')?.available).toBe(1);
    });

    it('on a failure, empties the table and offers a retry of the same page (B4)', () => {
      component.pageNavigations({ pageIndex: 2, pageSize: 10, length: 30 });
      reads[1].error({ status: 503 });

      // the paginator already says page 3: the table must not keep showing page 1 under it
      expect(component.loadError).toBeTrue();
      expect(component.list.data).toEqual([]);
      expect(component.stock.size).toBe(0);
      expect(component.pageIndex).toBe(2);

      component.retry();
      expect(products.read).toHaveBeenCalledTimes(3);
      expect(products.read.calls.mostRecent().args).toEqual([10, 2, { status: undefined, sort: undefined }]);
      reads[2].next(page(page3, 2));
      stocks[1].next([stockOf('c', 3)]);

      expect(component.loadError).toBeFalse();
      expect(component.list.data).toEqual(page3);
    });

    it('filters by status from the first page, and keeps the filter while paging', () => {
      component.pageNavigations({ pageIndex: 2, pageSize: 10, length: 30 });

      component.filterByStatus('INACTIVE');
      expect(products.read.calls.mostRecent().args).toEqual([10, 0, { status: 'INACTIVE', sort: undefined }]);

      component.pageNavigations({ pageIndex: 1, pageSize: 10, length: 30 });
      expect(products.read.calls.mostRecent().args).toEqual([10, 1, { status: 'INACTIVE', sort: undefined }]);

      component.filterByStatus(undefined);
      expect(products.read.calls.mostRecent().args).toEqual([10, 0, { status: undefined, sort: undefined }]);
    });

    it('sorts by the column the API knows it as, from the first page, and drops the sort when the column is cleared', () => {
      component.pageNavigations({ pageIndex: 2, pageSize: 10, length: 30 });

      component.sortBy({ active: 'buy', direction: 'desc' });
      expect(products.read.calls.mostRecent().args).toEqual([
        10,
        0,
        { status: undefined, sort: 'unitPurchasePrice,desc' }
      ]);

      component.sortBy({ active: 'sell', direction: 'asc' });
      expect(products.read.calls.mostRecent().args[2]).toEqual({ status: undefined, sort: 'unitPurchaseSale,asc' });

      component.sortBy({ active: 'sell', direction: '' });
      expect(products.read.calls.mostRecent().args[2]).toEqual({ status: undefined, sort: undefined });
    });

    it('keeps paging after a failure (the error does not end the stream)', () => {
      component.pageNavigations({ pageIndex: 1, pageSize: 10, length: 30 });
      reads[1].error({ status: 503 });

      component.pageNavigations({ pageIndex: 2, pageSize: 10, length: 30 });
      reads[2].next(page(page3, 2));
      stocks[1].next([]);

      expect(component.list.data).toEqual(page3);
    });

    it('shows the products without stock when only the stock fails', () => {
      component.pageNavigations({ pageIndex: 1, pageSize: 10, length: 30 });
      reads[1].next(page(page2, 1));
      stocks[1].error({ status: 500 });

      expect(component.list.data).toEqual(page2);
      expect(component.stock.size).toBe(0);
      expect(component.loadError).toBeFalse();
      expect(snackBar.showError).toHaveBeenCalledOnceWith('Não foi possível carregar o estoque', jasmine.anything());
    });

    it('goes back one page when the current one came back empty (its last item was removed)', () => {
      component.pageNavigations({ pageIndex: 2, pageSize: 10, length: 30 });
      reads[1].next(page([], 2, 20));

      expect(products.read.calls.mostRecent().args).toEqual([10, 1, { status: undefined, sort: undefined }]);
      reads[2].next(page(page2, 1, 20));
      stocks[1].next([]);
      expect(component.pageIndex).toBe(1);
      expect(component.list.data).toEqual(page2);
    });
  });

  describe('what the screen shows', () => {
    it('is loading until the first page arrives, and is not "empty" meanwhile', () => {
      component.ngOnInit();

      expect(component.loading).toBeTrue();
      expect(component.isEmpty).toBeFalse();

      reads[0].next(page([product], 0));
      stocks[0].next([]);

      expect(component.loading).toBeFalse();
    });

    it('keeps the current rows while the next page loads, with the loading bar on top', () => {
      component.ngOnInit();
      reads[0].next(page([product], 0));
      stocks[0].next([]);

      component.pageNavigations({ pageIndex: 1, pageSize: 10, length: 30 });

      expect(component.loading).toBeTrue();
      expect(component.list.data).toEqual([product]);
    });

    it('says the list is empty only when the API answered with no products', () => {
      component.ngOnInit();
      reads[0].next(page([], 0, 0));

      expect(component.isEmpty).toBeTrue();
      expect(component.loadError).toBeFalse();
    });

    it('is not "empty" after a failure: the error state shows instead', () => {
      component.ngOnInit();
      reads[0].error(new Error('offline'));

      expect(component.loadError).toBeTrue();
      expect(component.isEmpty).toBeFalse();
      expect(component.loading).toBeFalse();
    });

    it('marks low stock at 5 available or less', () => {
      expect(component.isLowStock(stockOf('a', 0))).toBeTrue();
      expect(component.isLowStock(stockOf('a', 5))).toBeTrue();
      expect(component.isLowStock(stockOf('a', 6))).toBeFalse();
    });
  });

  describe('actions on a row', () => {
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

      choice.next(true);
      expect(products.deactivate).toHaveBeenCalledOnceWith('p1');
    });

    it('frees the row when the confirmation is cancelled', () => {
      component.deactivate(product);
      choice.next(false);

      expect(products.deactivate).not.toHaveBeenCalled();
      expect(component.pending.has('p1')).toBeFalse();
    });

    it('takes closing the confirmation with Esc or a click outside as a no', () => {
      component.deactivate(product);
      choice.next(undefined);

      expect(products.deactivate).not.toHaveBeenCalled();
      expect(component.pending.has('p1')).toBeFalse();
    });

    it('opens the stock dialog with the product only: the dialog reads the current stock itself', () => {
      component.patchProduct(product);

      expect(dialog.open).toHaveBeenCalledOnceWith(jasmine.anything(), {
        width: '450px',
        data: { productId: 'p1', name: 'Mouse' }
      });
    });
  });
});
