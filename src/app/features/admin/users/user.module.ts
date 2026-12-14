import { NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../../shared/shared.module';
import { RolePickerComponent } from './role-picker/role-picker.component';
import { UserCreateComponent } from './user-create/user-create.component';
import { UserListComponent } from './user-list/user-list.component';
import { UserUpdateComponent } from './user-update/user-update.component';

/** The ADMIN's user pages. */
@NgModule({
  declarations: [UserUpdateComponent, UserCreateComponent, UserListComponent, RolePickerComponent],
  imports: [
    SharedModule,
    FormsModule,
    ReactiveFormsModule,
    // routerLink in the templates
    RouterModule
  ]
})
export class UserModule {}
