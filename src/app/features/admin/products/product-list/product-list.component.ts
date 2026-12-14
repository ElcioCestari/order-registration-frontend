import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ProductService } from '../../../../core/api/product.service';
import { InventoryService } from '../inventory.service';
import { Inventory } from '../../../../core/model/inventory';
import { Product } from '../../../../core/model/product';
import { errorReason } from '../../../../core/http/api-error';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { confirmAction } from '../../../../shared/ui/confirm-dialog.component';
import { BreakpointObserver } from '@angular/cdk/layout';
import { PageEvent } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import {
  QuantityPatchComponent,
  QuantityPatchData
} from '../quantity-patch/quantity-patch.component';
import { catchError, finalize, map, Observable, of, Subject, switchMap, take, takeUntil, tap } from 'rxjs';
import { PendingActions } from '../../../../core/pending-actions';
import { Page } from '../../../../core/model/page';

/** A page to load (zero-based index, like the API). */
interface PageRequest {
  index: number;
  size: number;
}

/** What one page request ended with: the page and its stock, or the error that prevented it. */
interface PageResult {
  request: PageRequest;
  page?: Page<Product>;
  stock?: Inventory[];
  stockError?: unknown;
  error?: unknown;
}

/** At or below this many available units, the stock shows in the warning color. A display threshold only. */
export const LOW_STOCK = 5;

@Component({
  selector: 'app-product-list',
  templateUrl: './product-list.component.html',
  styleUrls: ['./product-list.component.css']
})
export class ProductListComponent implements OnInit, OnDestroy {
  list = new MatTableDataSource<Product>([]);
  // cost price, stock and status only exist in the management; see setColumns
  displayedColumns: string[] = ['name', 'category', 'sell'];
  /** Stock of the products on the current page, by product id (management only). */
  stock = new Map<string, Inventory>();
  /** Below 600 px the table becomes a list of cards; width only, so a phone held sideways counts too. */
  readonly isHandset$ = this.responsive.observe('(max-width: 599.98px)').pipe(map(state => state.matches));
  /**
   * The management (/admin/products) instead of the catalog. The route decides, not the role: an ADMIN
   * who opens /catalog sees what a customer sees.
   */
  readonly manage: boolean = this.route.snapshot.data['manage'] === true;
  /** Rows with a dialog open or a request in flight; their buttons are disabled. */
  readonly pending = new PendingActions();

  // server-side pagination (page index is zero-based, like the API)
  pageIndex = 0;
  pageSize = 10;
  totalElements = 0;
  /** The last page asked for could not be loaded: the table is empty and offers a retry. */
  loadError = false;
  /** Why it did not load. */
  loadErrorReason = '';
  /** A page is on its way. The rows of the previous one stay until it arrives, under the loading bar. */
  loading = false;

  private readonly pageRequests = new Subject<PageRequest>();
  private readonly destroyed = new Subject<void>();

  constructor(
    private readonly router: Router,
    private readonly service: ProductService,
    private readonly inventory: InventoryService,
    private readonly snackBar: SnackbarService,
    private readonly dialog: MatDialog,
    private readonly responsive: BreakpointObserver,
    private readonly route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.setColumns();
    // Every page request goes through one stream. switchMap drops the request in flight when a new page
    // is asked for, so a late answer for an older page can never replace a newer one (B3).
    this.pageRequests
      .pipe(
        tap(() => (this.loading = true)),
        switchMap(request => this.fetch(request)),
        takeUntil(this.destroyed)
      )
      .subscribe(result => this.show(result));
    this.load();
  }

  ngOnDestroy(): void {
    // Material closes dialogs on the browser's back and forward only. An expired session goes to the login
    // through the router, and the stock dialog would stay open on top of it
    this.dialog.closeAll();
    this.destroyed.next();
    this.destroyed.complete();
  }

  newProduct(): void {
    this.router.navigate(['/admin/products/new']);
  }

  /** Loads the current page again, e.g. after a change to one of its products. */
  load(): void {
    this.pageRequests.next({ index: this.pageIndex, size: this.pageSize });
  }

  /** After a failed page: asks for the same page again. */
  retry(): void {
    this.load();
  }

  /**
   * The products of a page and, in the management, their stock, as one answer: the table never shows the
   * stock of another page next to them. Errors become values here, inside the switchMap: an error that
   * reached the outer stream would end it, and the paginator would stop working.
   */
  private fetch(request: PageRequest): Observable<PageResult> {
    return this.service.read(request.size, request.index, this.manage).pipe(
      switchMap(page =>
        !this.manage || page.content.length === 0
          ? of<PageResult>({ request, page, stock: [] })
          : this.inventory.findByProductIds(page.content.map(p => p.id!)).pipe(
              map((stock): PageResult => ({ request, page, stock })),
              // the products are still worth showing; the stock column shows "-"
              catchError(stockError => of<PageResult>({ request, page, stock: [], stockError }))
            )
      ),
      catchError(error => of<PageResult>({ request, error }))
    );
  }

  private show(result: PageResult): void {
    this.loading = false;
    // the paginator already shows the requested page, so the table follows it even on failure (B4)
    this.pageIndex = result.request.index;
    this.pageSize = result.request.size;
    if (!result.page) {
      // an empty table under "page 3" rather than page 2's rows under it: nobody acts on the wrong items
      this.loadError = true;
      this.loadErrorReason = errorReason(result.error);
      this.list.data = [];
      this.stock = new Map();
      return;
    }
    // the last item of the last page was removed: show the previous page
    if (result.page.empty && result.request.index > 0) {
      this.pageRequests.next({ index: result.request.index - 1, size: result.request.size });
      return;
    }
    this.loadError = false;
    this.list.data = result.page.content;
    this.totalElements = result.page.totalElements;
    this.stock = new Map(result.stock!.map(item => [item.productId, item]));
    if (result.stockError) {
      this.snackBar.showError('Não foi possível carregar o estoque', result.stockError);
    }
  }

  private setColumns(): void {
    this.displayedColumns = this.manage
      ? ['name', 'category', 'buy', 'sell', 'available', 'status', 'actions']
      : // a customer has no action on a product yet; "add to cart" comes in step 3 (B12)
        ['name', 'category', 'sell'];
  }

  /** The API answered with no products at all: not while loading, and not after a failure. */
  get isEmpty(): boolean {
    return !this.loading && !this.loadError && this.list.data.length === 0;
  }

  isLowStock(item: Inventory): boolean {
    return item.available <= LOW_STOCK;
  }

  /** pageIndex and pageSize change only when the answer arrives (show). */
  pageNavigations(event: PageEvent): void {
    this.pageRequests.next({ index: event.pageIndex, size: event.pageSize });
  }

  edit(product: Product): void {
    this.router.navigate(['/admin/products', product.id, 'edit']);
  }

  patchProduct(product: Product): void {
    // one stock dialog per product: a double click would open two, one on top of the other
    if (!this.pending.start(product.id!)) {
      return;
    }
    this.openDialogPatchQuantity(product)
      .afterClosed()
      .pipe(take(1))
      .subscribe(saved => {
        this.pending.end(product.id!);
        if (saved === true) {
          this.load();
        }
      });
  }

  /** Asks first: an inactive product leaves the catalog and can no longer be ordered. */
  deactivate(product: Product): void {
    if (!this.pending.start(product.id!)) {
      return;
    }
    this.confirmDeactivate(product)
      .pipe(take(1))
      .subscribe(confirmed => {
        if (confirmed) {
          this.changeStatus(product, this.service.deactivate(product.id!), {
            done: 'Produto inativado!',
            failed: 'Não foi possível inativar o produto'
          });
        } else {
          this.pending.end(product.id!);
        }
      });
  }

  /** No confirmation: reactivating is the undo of a deactivation. */
  activate(product: Product): void {
    if (!this.pending.start(product.id!)) {
      return;
    }
    this.changeStatus(product, this.service.activate(product.id!), {
      done: 'Produto reativado!',
      failed: 'Não foi possível reativar o produto'
    });
  }

  /** Expects the row to be taken in `pending`; frees it when the request ends, success or not. */
  private changeStatus(
    product: Product,
    request: Observable<Product>,
    messages: { done: string; failed: string }
  ): void {
    request
      .pipe(
        take(1),
        finalize(() => this.pending.end(product.id!))
      )
      .subscribe({
        next: () => {
          this.snackBar.show(messages.done);
          this.load();
        },
        error: err => this.snackBar.showError(messages.failed, err)
      });
  }

  private confirmDeactivate(product: Product): Observable<boolean> {
    return confirmAction(this.dialog, {
      title: 'Inativar produto?',
      message: `${product.name} sai do catálogo e não pode mais ser pedido. Dá para reativar depois.`,
      confirmLabel: 'Inativar',
      danger: true
    });
  }

  openDialogPatchQuantity(product: Product): MatDialogRef<QuantityPatchComponent, boolean> {
    // the dialog reads the current stock itself: the table may be stale (or lack it), and starting from a
    // wrong number, 0 in particular, could wipe the real stock if saved without a look
    const data: QuantityPatchData = { productId: product.id!, name: product.name };
    return this.dialog.open(QuantityPatchComponent, { width: '450px', data });
  }
}
