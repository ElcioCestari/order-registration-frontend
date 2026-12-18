import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs';
import { Product } from '../../../../core/model/product';
import { errorReason, FieldErrors, toApiError } from '../../../../core/http/api-error';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { ProductService } from '../../../../core/api/product.service';
import { ProductFormValue } from '../product-form/product-form.component';

@Component({
  selector: 'app-product-update',
  templateUrl: './product-update.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class ProductUpdateComponent implements OnInit, OnDestroy {
  /**
   * The stored product; undefined while it loads. The form only appears once it is here: an empty form
   * shown meanwhile, or after a failed load, could be saved over the real product (B18).
   */
  product?: Product;
  loadError = false;
  /** Why it did not load. */
  loadErrorReason = '';
  /** Fields the API refused in the last attempt. */
  fieldErrors: FieldErrors = {};
  /** True from "salvar" until the request fails (on success the page is left). */
  saving = false;

  /**
   * The page was left with the save still on its way (the sidebar stays clickable). The save goes on, as
   * cancelling would not undo it on the server, and its message still shows; only the navigation is off.
   */
  private left = false;

  // the route is admin/products/:id/edit, so the id is always there
  private readonly id = this.activeRoute.snapshot.paramMap.get('id') ?? '';

  constructor(
    private readonly router: Router,
    private readonly service: ProductService,
    private readonly snackBar: SnackbarService,
    private readonly activeRoute: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.left = true;
  }

  retry(): void {
    this.load();
  }

  cancel(): void {
    this.router.navigate(['/admin/products']);
  }

  update(value: ProductFormValue): void {
    if (this.saving || !this.product) {
      return;
    }
    this.saving = true;
    // PUT replaces the product: start from the stored one, so the fields the form does not show (id, status)
    // go back as they were
    const changed: Product = {
      ...this.product,
      name: value.name,
      description: value.description,
      category: value.category,
      unitPurchasePrice: value.unitPurchasePrice ?? undefined,
      unitPurchaseSale: value.unitPurchaseSale
    };
    this.service
      .update(changed)
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.snackBar.show('Produto salvo!');
          if (!this.left) {
            this.router.navigate(['/admin/products']);
          }
        },
        error: err => {
          this.saving = false;
          this.fieldErrors = toApiError(err).fieldErrors;
          this.snackBar.showError('Não foi possível salvar o produto', err);
        }
      });
  }

  private load(): void {
    this.loadError = false;
    this.service
      .readById(this.id)
      .pipe(take(1))
      .subscribe({
        next: product => (this.product = product),
        error: err => {
          this.loadError = true;
          this.loadErrorReason = errorReason(err, { 404: 'Ele não existe mais: pode ter sido removido.' });
        }
      });
  }
}
