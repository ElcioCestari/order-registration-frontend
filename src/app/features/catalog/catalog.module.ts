import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { ProductListComponent } from '../admin/products/product-list/product-list.component';
import { ProductListModule } from '../admin/products/product-list.module';

/** /catalog: what is for sale, without the management's cost, stock and actions. */
@NgModule({
  imports: [ProductListModule, RouterModule.forChild([{ path: '', component: ProductListComponent }])]
})
export class CatalogModule {}
