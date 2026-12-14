import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { SharedModule } from '../shared/shared.module';
import { ProductCreateComponent } from './components/product-create/product-create.component';
import { ProductFormComponent } from './components/product-form/product-form.component';
import { ProductUpdateComponent } from './components/product-update/product-update.component';
import { ProductListModule } from './product-list.module';

/** The ADMIN's product pages. */
@NgModule({
  declarations: [ProductUpdateComponent, ProductCreateComponent, ProductFormComponent],
  imports: [SharedModule, ReactiveFormsModule, ProductListModule]
})
export class ProductModule {}
