import { NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { SharedModule } from '../../../shared/shared.module';
import { ProductCreateComponent } from './product-create/product-create.component';
import { ProductFormComponent } from './product-form/product-form.component';
import { ProductListComponent } from './product-list/product-list.component';
import { ProductUpdateComponent } from './product-update/product-update.component';
import { QuantityPatchComponent } from './quantity-patch/quantity-patch.component';

/** The ADMIN's product pages. */
@NgModule({
  declarations: [
    ProductListComponent,
    ProductCreateComponent,
    ProductUpdateComponent,
    ProductFormComponent,
    QuantityPatchComponent
  ],
  imports: [SharedModule, FormsModule, ReactiveFormsModule]
})
export class ProductModule {}
