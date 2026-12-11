import { Component, OnInit } from '@angular/core';
import { UserSystem } from '../../../core/model/user-system';
import { UserService } from '../../service/user.service';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { Router } from '@angular/router';
import { take } from 'rxjs';

@Component({
  selector: 'app-user-create',
  templateUrl: './user-create.component.html',
  styleUrls: ['./user-create.component.css']
})
export class UserCreateComponent implements OnInit {
  user: UserSystem = {
    username: '',
    password: '',
    authorities: ['CUSTOMER']
  };
  /** True from "salvar" until the request fails (on success the page is left). */
  saving = false;

  constructor(
    private readonly service: UserService,
    private readonly snackBar: SnackbarService,
    private readonly router: Router
  ) {}
  ngOnInit(): void {}

  save() {
    // a second request would get 409 and say "already exists" about the user the first one just created
    if (this.saving) {
      return;
    }
    this.saving = true;
    this.service
      .save(this.user)
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.snackBar.show('usuário salvo!');
          this.router.navigate(['/user/list']);
        },
        error: err => {
          this.saving = false;
          console.error(err);
          // 409: the API rejects duplicate usernames
          this.snackBar.showError(err.status === 409 ? 'esse usuário já existe' : 'algo deu errado', err);
        }
      });
  }
}
