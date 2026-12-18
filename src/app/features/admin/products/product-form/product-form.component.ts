import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  ChangeDetectionStrategy
} from '@angular/core';
import { UntypedFormBuilder, Validators } from '@angular/forms';
import { PRICE_MAX, STOCK_MAX } from '../../../../core/api/limits';
import { FieldErrors } from '../../../../core/http/api-error';
import { CategoryService } from '../../../../core/api/category.service';
import { Category } from '../../../../core/model/category';
import { Product } from '../../../../core/model/product';
import { showFieldErrors } from '../../../../shared/server-errors';
import { integer, maxDecimals, notBlank } from '../../../../shared/validators';

export interface ProductFormValue {
  name: string;
  description: string;
  category: Category;
  unitPurchasePrice: number | null;
  unitPurchaseSale: number;
  /** Create only: the product's first physical count. */
  initialStock: number | null;
}

/** null for an empty field, a number otherwise: an emptied number input gives null or "". */
const toNumber = (value: unknown): number | null =>
  value === null || value === undefined || value === '' ? null : Number(value);

/**
 * The product form of both create and edit (Q9: they used to repeat the fields and drift apart, "campo
 * obrigatório" on one and "campo obrigatorio" on the other). It only collects and validates: the page
 * around it saves, and tells it when it is saving.
 */
@Component({
  selector: 'app-product-form',
  templateUrl: './product-form.component.html',
  styleUrls: ['./product-form.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class ProductFormComponent implements OnChanges {
  @Input() mode: 'create' | 'edit' = 'create';
  /** Edit: the values to start from. */
  @Input() product?: Product;
  @Input() saving = false;
  /** What the API refused in the last save, shown on the fields. */
  @Input() fieldErrors: FieldErrors = {};
  @Output() readonly save = new EventEmitter<ProductFormValue>();
  @Output() readonly cancelled = new EventEmitter<void>();

  /** From the API; the ones this app knows until they arrive. */
  categories: Category[] = Object.values(Category);
  readonly PRICE_MAX = PRICE_MAX;
  readonly STOCK_MAX = STOCK_MAX;

  // the same rules as ProductRequestDTO and InventoryUpdateRequestDTO (B7); see core/api/limits.ts
  readonly form = this.fb.group({
    name: ['', [Validators.required, notBlank]],
    description: [''],
    category: [Category.NOT_DEFINED, Validators.required],
    unitPurchasePrice: [null, [Validators.min(0), Validators.max(PRICE_MAX), maxDecimals(2)]],
    // > 0 in the API: with cents only, 0.01 is the smallest
    unitPurchaseSale: [null, [Validators.required, Validators.min(0.01), Validators.max(PRICE_MAX), maxDecimals(2)]],
    initialStock: [null, [Validators.min(0), Validators.max(STOCK_MAX), integer]]
  });

  constructor(private readonly fb: UntypedFormBuilder, categories: CategoryService) {
    categories.read().subscribe(keys => (this.categories = keys));
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['product'] && this.product) {
      this.form.patchValue({
        name: this.product.name,
        description: this.product.description ?? '',
        category: this.product.category,
        unitPurchasePrice: this.product.unitPurchasePrice ?? null,
        unitPurchaseSale: this.product.unitPurchaseSale
      });
    }
    if (changes['fieldErrors']) {
      showFieldErrors(this.form, this.fieldErrors);
    }
  }

  /**
   * Selling below cost is allowed (a sale, clearance) but worth a second look: a warning, not an error.
   * The old form promised "valor deve ser maior que" without checking it.
   */
  get belowCost(): boolean {
    const cost = toNumber(this.form.value.unitPurchasePrice);
    const sale = toNumber(this.form.value.unitPurchaseSale);
    return cost !== null && sale !== null && sale < cost;
  }

  submit(): void {
    if (this.saving) {
      return;
    }
    if (this.form.invalid) {
      // every error at once, instead of only those of the fields already visited
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.value;
    this.save.emit({
      name: value.name.trim(),
      description: value.description ?? '',
      category: value.category,
      unitPurchasePrice: toNumber(value.unitPurchasePrice),
      // required: the form is valid here, so it holds a number
      unitPurchaseSale: Number(value.unitPurchaseSale),
      initialStock: toNumber(value.initialStock)
    });
  }
}
