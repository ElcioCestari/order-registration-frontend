import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { StatusKind, statusDisplay } from '../labels';

/** <app-status-badge kind="product" [value]="product.status"> → a green "Ativo" pill. */
@Component({
  selector: 'app-status-badge',
  template: `
    <span class="badge" [ngClass]="'tone-' + display.tone">
      @if (display.icon) {
      <mat-icon class="icon" aria-hidden="true">{{ display.icon }}</mat-icon>
      } @if (!display.icon) {
      <span class="dot" aria-hidden="true"></span>
      }
      {{ display.label }}
    </span>
  `,
  styles: [
    `
      .badge {
        display: inline-flex;
        align-items: center;
        gap: var(--space-1);
        padding: 2px var(--space-2);
        border: 1px solid;
        border-radius: var(--radius-full);
        font: var(--text-small);
        font-weight: 500;
        white-space: nowrap;
      }
      .icon {
        width: 14px;
        height: 14px;
        font-size: 14px;
      }
      .dot {
        width: 6px;
        height: 6px;
        border-radius: var(--radius-full);
        background-color: currentColor;
      }
      .tone-success {
        color: var(--color-success-text);
        background-color: var(--color-success-bg);
        border-color: var(--color-success-border);
      }
      .tone-warning {
        color: var(--color-warning-text);
        background-color: var(--color-warning-bg);
        border-color: var(--color-warning-border);
      }
      .tone-error {
        color: var(--color-error-text);
        background-color: var(--color-error-bg);
        border-color: var(--color-error-border);
      }
      .tone-info {
        color: var(--color-info-text);
        background-color: var(--color-info-bg);
        border-color: var(--color-info-border);
      }
      .tone-neutral {
        color: var(--color-neutral-text);
        background-color: var(--color-neutral-bg);
        border-color: var(--color-neutral-border);
      }
    `
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false
})
export class StatusBadgeComponent {
  @Input() kind: StatusKind = 'product';
  @Input() value = '';

  get display() {
    return statusDisplay(this.kind, this.value);
  }
}
