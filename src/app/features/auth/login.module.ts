import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthPageModule } from './auth-page/auth-page.module';
import { UserLoginComponent } from './user-login/user-login.component';

/** /login, apart from the user management, which a visitor never needs. */
@NgModule({
  declarations: [UserLoginComponent],
  imports: [AuthPageModule, FormsModule, RouterModule.forChild([{ path: '', component: UserLoginComponent }])]
})
export class LoginModule {}
