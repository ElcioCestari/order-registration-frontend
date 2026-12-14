import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SharedModule } from '../shared/shared.module';
import { ProductListComponent } from './components/product-list/product-list.component';
import { QuantityPatchComponent } from './components/product-patch/quantity-patch/quantity-patch.component';

/**
 * The list alone, because both the catalog and the management use it and a component belongs to one
 * module. The customer's catalog gets a page of its own in step 3.2; the list then moves to the admin.
 */
@NgModule({
  declarations: [ProductListComponent, QuantityPatchComponent],
  imports: [SharedModule, FormsModule],
  exports: [ProductListComponent]
})
export class ProductListModule {}
