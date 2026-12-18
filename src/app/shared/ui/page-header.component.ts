import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/**
 * Title of a page, with an optional subtitle and actions on the right:
 * <app-page-header title="Produtos" subtitle="Catálogo, preços e estoque">
 *   <button mat-flat-button color="primary">Novo produto</button>
 * </app-page-header>
 */
@Component({
  selector: 'app-page-header',
  template: `
    <div class="text">
      <h1 class="title">{{ title }}</h1>
      @if (subtitle) {
      <p class="subtitle">{{ subtitle }}</p>
      }
    </div>
    <div class="actions"><ng-content></ng-content></div>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: var(--space-4);
        margin-bottom: var(--space-6);
      }
      .title {
        margin: 0;
        color: var(--color-text);
        font: var(--text-title);
      }
      .subtitle {
        margin: var(--space-1) 0 0;
        color: var(--color-text-secondary);
        font: var(--text-body);
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-2);
      }
      .actions:empty {
        display: none;
      }
    `
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false
})
export class PageHeaderComponent {
  @Input() title = '';
  @Input() subtitle?: string;
}
