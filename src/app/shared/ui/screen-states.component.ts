import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';

// The three states a screen shows besides its data (Q7): loading, empty and error. Each list decides when;
// these only make the three look and read the same everywhere.

const STATE_STYLES = `
  :host {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-12) var(--space-6);
    text-align: center;
  }
  .icon {
    width: 40px;
    height: 40px;
    font-size: 40px;
    color: var(--color-text-muted);
  }
  .title {
    margin: var(--space-2) 0 0;
    color: var(--color-text);
    font: var(--text-heading);
  }
  .message {
    max-width: 420px;
    margin: 0;
    color: var(--color-text-secondary);
    font: var(--text-body);
  }
  .actions {
    margin-top: var(--space-3);
  }
  .actions:empty {
    display: none;
  }
`;

/** <app-loading label="Carregando produtos"> → an indeterminate bar that screen readers announce. */
@Component({
  selector: 'app-loading',
  template: `<mat-progress-bar mode="indeterminate" [attr.aria-label]="label"></mat-progress-bar>`,
  styles: [':host { display: block; }'],
  // a live region: a screen reader says "carregando" instead of silence
  host: { role: 'status', '[attr.aria-label]': 'label' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false
})
export class LoadingComponent {
  @Input() label = 'Carregando';
}

/** Nothing to show, said plainly, with an optional action: <app-empty-state ...><button>…</button></app-empty-state> */
@Component({
  selector: 'app-empty-state',
  template: `
    <mat-icon class="icon" aria-hidden="true">{{ icon }}</mat-icon>
    <h2 class="title">{{ title }}</h2>
    @if (message) {
    <p class="message">{{ message }}</p>
    }
    <div class="actions"><ng-content></ng-content></div>
  `,
  styles: [STATE_STYLES],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false
})
export class EmptyStateComponent {
  @Input() icon = 'inbox';
  @Input() title = 'Nada por aqui';
  @Input() message?: string;
}

/** A load that failed, in place of the data, with "Tentar novamente": <app-error-state (retry)="load()"> */
@Component({
  selector: 'app-error-state',
  template: `
    <mat-icon class="icon error" aria-hidden="true">error_outline</mat-icon>
    <h2 class="title">{{ title }}</h2>
    <p class="message">{{ message }}</p>
    <div class="actions">
      <button type="button" mat-stroked-button color="primary" (click)="retry.emit()">
        <mat-icon aria-hidden="true">refresh</mat-icon>
        Tentar novamente
      </button>
    </div>
  `,
  styles: [STATE_STYLES, '.icon.error { color: var(--color-error-solid); }'],
  host: { role: 'alert' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false
})
export class ErrorStateComponent {
  @Input() title = 'Não foi possível carregar';
  @Input() message = 'Verifique a conexão e tente novamente.';
  @Output() readonly retry = new EventEmitter<void>();
}
