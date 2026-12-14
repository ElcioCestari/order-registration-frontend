import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../shared/shared.module';
import { UserLoginComponent } from './components/user-login/user-login.component';

/** /login, the only public page with a form; apart from the user management, which a visitor never needs. */
@NgModule({
  declarations: [UserLoginComponent],
  imports: [SharedModule, FormsModule, RouterModule.forChild([{ path: '', component: UserLoginComponent }])]
})
export class LoginModule {}
