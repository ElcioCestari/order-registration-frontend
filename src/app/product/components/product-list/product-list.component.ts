import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ProductService } from '../../services/product.service';
import { InventoryService } from '../../services/inventory.service';
import { Inventory } from '../../../core/model/inventory';
import { Product } from '../../../core/model/product';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../../core/components/confirm-dialog/confirm-dialog.component';
import { Choice } from '../../../core/model/choice';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { PageEvent } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { QuantityPatchComponent } from '../product-patch/quantity-patch/quantity-patch.component';
import { filter, Observable, switchMap, take } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-product-list',
  templateUrl: './product-list.component.html',
  styleUrls: ['./product-list.component.css']
})
export class ProductListComponent implements OnInit {
  list = new MatTableDataSource<Product>([]);
  // cost price, stock and status only exist for the ADMIN; see setColumns
  displayedColumns: string[] = ['name', 'category', 'sell', 'actions'];
  /** Stock of the products on the current page, by product id (ADMIN only). */
  stock = new Map<string, Inventory>();
  isMobile = false;
  readonly isAdmin$ = this.auth.isAdmin$;

  // server-side pagination (page index is zero-based, like the API)
  pageIndex = 0;
  pageSize = 10;
  totalElements = 0;

  constructor(
    private readonly router: Router,
    private readonly service: ProductService,
    private readonly inventory: InventoryService,
    private readonly snackBar: SnackbarService,
    private readonly dialog: MatDialog,
    private readonly responsive: BreakpointObserver,
    private readonly auth: AuthService
  ) {}

  ngOnInit(): void {
    this.isAdmin$.pipe(take(1)).subscribe(isAdmin => this.setColumns(isAdmin));
    this.load();
    this.responsive.observe(Breakpoints.HandsetPortrait).subscribe(result => {
      this.isMobile = result.matches;
    });
  }

  newProduct(): void {
    this.router.navigate(['/products/create']);
  }

  load(): void {
    this.isAdmin$
      .pipe(
        take(1),
        switchMap(isAdmin => this.service.read(this.pageSize, this.pageIndex, isAdmin))
      )
      .subscribe({
        next: page => {
          // the last item of the last page was removed: show the previous page
          if (page.empty && this.pageIndex > 0) {
            this.pageIndex--;
            this.load();
            return;
          }
          this.list.data = page.content;
          this.totalElements = page.totalElements;
          this.loadStock(page.content);
        },
        error: err => this.snackBar.showError('Não foi possível carregar os produtos', err)
      });
  }

  /** One request for the whole page; only the ADMIN sees stock. */
  private loadStock(products: Product[]): void {
    this.isAdmin$
      .pipe(
        take(1),
        filter(isAdmin => isAdmin && products.length > 0),
        switchMap(() => this.inventory.findByProductIds(products.map(p => p.id!)))
      )
      .subscribe({
        next: items => (this.stock = new Map(items.map(item => [item.productId, item]))),
        error: err => this.snackBar.showError('Não foi possível carregar o estoque', err)
      });
  }

  private setColumns(isAdmin: boolean): void {
    this.displayedColumns = isAdmin
      ? ['name', 'category', 'buy', 'sell', 'available', 'status', 'actions']
      : ['name', 'category', 'sell', 'actions'];
  }

  pageNavigations(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.load();
  }

  edit(product: Product): void {
    this.router.navigate([`/products/update/${product.id}`]);
  }

  patchProduct(product: Product): void {
    this.openDialogPatchQuantity(product)
      .afterClosed()
      .pipe(take(1))
      .subscribe(choice => {
        if (choice === Choice.OK) {
          this.load();
        }
      });
  }

  /** Asks first: an inactive product leaves the catalog and can no longer be ordered. */
  deactivate(product: Product): void {
    this.openDeactivateDialog(product)
      .afterClosed()
      .pipe(take(1))
      .subscribe(userChoice => {
        if (userChoice === Choice.OK) {
          this.changeStatus(this.service.deactivate(product.id!), 'produto inativado!');
        }
      });
  }

  /** No confirmation: reactivating is the undo of a deactivation. */
  activate(product: Product): void {
    this.changeStatus(this.service.activate(product.id!), 'produto reativado!');
  }

  private changeStatus(request: Observable<Product>, message: string): void {
    request.pipe(take(1)).subscribe({
      next: () => {
        this.snackBar.show(message);
        this.load();
      },
      error: err => this.snackBar.showError('Algo deu errado!', err)
    });
  }

  openDeactivateDialog(product: Product): MatDialogRef<any> {
    return this.dialog.open(ConfirmDialogComponent, {
      width: '450px',
      data: {
        title: 'inativar',
        value: `${product.name}? Ele sai do catálogo e não pode mais ser pedido; dá para reativar depois.`
      }
    });
  }

  openDialogPatchQuantity(product: Product): MatDialogRef<QuantityPatchComponent> {
    // the dialog edits a copy, so the table only changes after a successful save
    const current = this.stock.get(product.id!);
    return this.dialog.open(QuantityPatchComponent, {
      width: '450px',
      data: { productId: product.id!, name: product.name, physical: current?.physical ?? 0 }
    });
  }
}
