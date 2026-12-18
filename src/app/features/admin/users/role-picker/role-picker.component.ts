import { Component, forwardRef, ChangeDetectionStrategy } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Role } from '../../../../core/model/role';
import { rolesLabel } from '../../../../shared/labels';

/**
 * The roles of a user as checkboxes, one per role with what it allows. A form control like an input:
 * formControlName="authorities" or [(ngModel)], with the roles as a string array, the API's format.
 * Replaces a multiple select that showed "ADMIN" and "CUSTOMER" and hid the choices until opened.
 */
@Component({
  selector: 'app-role-picker',
  template: `
    <fieldset class="roles" [disabled]="disabled">
      <legend class="legend">Perfis</legend>
      @for (role of roles; track role) {
      <mat-checkbox
        class="role"
        [checked]="value.includes(role.value)"
        [disabled]="disabled"
        (change)="toggle(role.value, $event.checked)"
      >
        <span class="name">{{ role.label }}</span>
        <span class="description">{{ role.description }}</span>
      </mat-checkbox>
      }
    </fieldset>
  `,
  styles: [
    `
      .roles {
        display: flex;
        flex-direction: column;
        gap: var(--space-3);
        margin: 0;
        padding: 0;
        border: none;
      }
      .legend {
        margin-bottom: var(--space-1);
        color: var(--color-text-secondary);
        font: var(--text-body-strong);
      }
      .name {
        display: block;
        color: var(--color-text);
        font: var(--text-body-strong);
      }
      .description {
        display: block;
        color: var(--color-text-muted);
        font: var(--text-small);
        white-space: normal;
      }
    `
  ],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => RolePickerComponent), multi: true }],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class RolePickerComponent implements ControlValueAccessor {
  readonly roles = [
    { value: Role.ADMIN, label: rolesLabel(Role.ADMIN), description: 'Gerencia produtos, estoque e usuários' },
    { value: Role.CUSTOMER, label: rolesLabel(Role.CUSTOMER), description: 'Faz pedidos pelo catálogo' }
  ];
  value: string[] = [];
  disabled = false;

  private onChange: (value: string[]) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  toggle(role: string, checked: boolean): void {
    const others = this.value.filter(item => item !== role);
    // keep the order of the list, whatever order the boxes were ticked in
    this.value = this.roles.map(item => item.value).filter(item => (item === role ? checked : others.includes(item)));
    this.onChange(this.value);
    this.onTouched();
  }

  writeValue(value: string[] | null): void {
    this.value = value ?? [];
  }

  registerOnChange(fn: (value: string[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
  }
}
