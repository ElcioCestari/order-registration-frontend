import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { SharedModule } from '../../../shared/shared.module';
import { ProductCreateComponent } from './product-create/product-create.component';
import { ProductFormComponent } from './product-form/product-form.component';
import { ProductUpdateComponent } from './product-update/product-update.component';
import { ProductListModule } from './product-list.module';

/** The ADMIN's product pages. */
@NgModule({
  declarations: [ProductUpdateComponent, ProductCreateComponent, ProductFormComponent],
  imports: [SharedModule, ReactiveFormsModule, ProductListModule]
})
export class ProductModule {}
