import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import {UserCreateComponent} from "./components/user-create/user-create.component";
import { SharedModule } from '../shared/shared.module';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import {UserUpdateComponent} from "./user-update/user-update.component";
import {UserLoginComponent} from "./components/user-login/user-login.component";
import {UserListComponent} from "./components/user-list/user-list.component";
import { RolePickerComponent } from './components/role-picker/role-picker.component';



@NgModule({
  declarations: [
    UserUpdateComponent,
    UserCreateComponent,
    UserLoginComponent,
    UserListComponent,
    RolePickerComponent
  ],
  imports: [
    CommonModule,
    SharedModule,
    FormsModule,
    ReactiveFormsModule,
    // routerLink in the templates
    RouterModule
  ]
})
export class UserModule { }
