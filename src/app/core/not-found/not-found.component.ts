import { Component, ChangeDetectionStrategy } from '@angular/core';

/** Any URL no route matches, e.g. an old or mistyped link: a message instead of a blank page. */
@Component({
  selector: 'app-not-found',
  template: `
    <mat-card appearance="outlined" class="not-found">
      <mat-card-title>Página não encontrada</mat-card-title>
      <mat-card-content>
        <p>O endereço que você abriu não existe ou mudou de lugar.</p>
      </mat-card-content>
      <mat-card-actions>
        <a mat-raised-button color="primary" routerLink="/">ir para o início</a>
      </mat-card-actions>
    </mat-card>
  `,
  styles: ['.not-found { margin: 10px; }'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class NotFoundComponent {}
