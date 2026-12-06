import { Component } from '@angular/core';
import { Product } from '../../../core/model/product';
import { Category } from '../../../core/model/category';
import { Router } from '@angular/router';
import { ProductService } from '../../services/product.service';
import { InventoryService } from '../../services/inventory.service';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { take } from 'rxjs';

@Component({
  selector: 'app-product-create',
  templateUrl: './product-create.component.html',
  styleUrls: ['./product-create.component.css']
})
export class ProductCreateComponent {
  readonly categories: string[] = Object.values(Category);
  product: Product = {
    name: '',
    description: '',
    unitPurchaseSale: 0,
    category: Category.NOT_DEFINED
  };
  /** Optional: stock lives in the inventory, so it is saved by a second call once the product exists. */
  initialStock?: number;

  constructor(
    private readonly router: Router,
    private readonly service: ProductService,
    private readonly inventory: InventoryService,
    private readonly snackBar: SnackbarService
  ) {}

  cancel(): void {
    this.snackBar.show(`Operação cancelada`);
    this.router.navigate(['/products/list']);
  }

  save(): void {
    this.service
      .save(this.product)
      .pipe(take(1))
      .subscribe({
        next: created => this.saveInitialStock(created),
        error: err => this.snackBar.showError(`Algo deu errado!`, err)
      });
  }

  /**
   * The product already exists here. If the stock fails, the product stays with stock 0 (a safe state: it
   * cannot be sold) and the admin can set it from the list.
   */
  private saveInitialStock(created: Product): void {
    if (!this.initialStock) {
      this.done('Produto salvo!');
      return;
    }
    this.inventory
      .setPhysical(created.id!, this.initialStock)
      .pipe(take(1))
      .subscribe({
        next: () => this.done('Produto salvo!'),
        error: err => {
          this.snackBar.showError('Produto salvo, mas o estoque não. Ajuste a quantidade pela lista.', err);
          this.router.navigate(['/products/list']);
        }
      });
  }

  private done(message: string): void {
    this.snackBar.show(message);
    this.router.navigate(['/products/list']);
  }
}
