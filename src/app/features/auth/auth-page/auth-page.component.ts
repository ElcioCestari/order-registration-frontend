import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/** The pages outside the shell, login and sign-up: the brand and a card with the content. */
@Component({
  selector: 'app-auth-page',
  template: `
    <a class="brand" routerLink="/">
      <span class="brand-mark" aria-hidden="true"></span>
      Brothers Electronics
    </a>
    <section class="card" aria-labelledby="auth-title">
      <h1 id="auth-title" class="title">{{ title }}</h1>
      <ng-content></ng-content>
    </section>
  `,
  styleUrls: ['./auth-page.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false
})
export class AuthPageComponent {
  @Input() title = '';
}
