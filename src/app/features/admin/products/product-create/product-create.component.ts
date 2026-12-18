import { Component, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { NewProduct, Product } from '../../../../core/model/product';
import { Router } from '@angular/router';
import { ProductService } from '../../../../core/api/product.service';
import { InventoryService } from '../inventory.service';
import { FieldErrors, toApiError } from '../../../../core/http/api-error';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { take } from 'rxjs';
import { ProductFormValue } from '../product-form/product-form.component';

/** The fields of the form that make the product itself; the initial stock goes to the inventory. */
function toNewProduct(value: ProductFormValue): NewProduct {
  return {
    name: value.name,
    description: value.description,
    category: value.category,
    unitPurchasePrice: value.unitPurchasePrice ?? undefined,
    unitPurchaseSale: value.unitPurchaseSale
  };
}

@Component({
  selector: 'app-product-create',
  templateUrl: './product-create.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class ProductCreateComponent implements OnDestroy {
  /**
   * True from the first "salvar" on. It goes back to false only if the product could not be created: once
   * it exists the page is left, and a second save would create a duplicate (products have no unique key).
   */
  saving = false;
  /** Fields the API refused in the last attempt. */
  fieldErrors: FieldErrors = {};
  /**
   * The page was left with the save still on its way (the sidebar stays clickable). The save goes on, as
   * cancelling would not undo it on the server, and its message still shows; only the navigation is off.
   */
  private left = false;

  constructor(
    private readonly router: Router,
    private readonly service: ProductService,
    private readonly inventory: InventoryService,
    private readonly snackBar: SnackbarService
  ) {}

  ngOnDestroy(): void {
    this.left = true;
  }

  cancel(): void {
    this.router.navigate(['/admin/products']);
  }

  save(value: ProductFormValue): void {
    // the disabled button is only the visible part: Enter, or a click before the view updates, still lands here
    if (this.saving) {
      return;
    }
    this.saving = true;
    this.service
      .save(toNewProduct(value))
      .pipe(take(1))
      .subscribe({
        next: created => this.saveInitialStock(created, value.initialStock),
        error: err => {
          this.saving = false;
          this.fieldErrors = toApiError(err).fieldErrors;
          this.snackBar.showError('Não foi possível cadastrar o produto', err);
        }
      });
  }

  /**
   * The product already exists here. If the stock fails, the product stays with stock 0 (a safe state: it
   * cannot be sold) and the admin can set it from the list.
   */
  private saveInitialStock(created: Product, initialStock: number | null): void {
    // stock lives in the inventory, so it is saved by a second call once the product exists
    if (!initialStock) {
      this.done('Produto salvo!');
      return;
    }
    this.inventory
      .setPhysical(created.id, initialStock)
      .pipe(take(1))
      .subscribe({
        next: () => this.done('Produto salvo!'),
        error: err => {
          this.snackBar.showError('Produto salvo, mas o estoque não: ajuste a quantidade pela lista', err);
          this.backToList();
        }
      });
  }

  private done(message: string): void {
    this.snackBar.show(message);
    this.backToList();
  }

  private backToList(): void {
    if (!this.left) {
      this.router.navigate(['/admin/products']);
    }
  }
}
