import { Role } from '../../../../core/model/role';
import { RolePickerComponent } from './role-picker.component';

describe('RolePickerComponent', () => {
  let picker: RolePickerComponent;
  let changes: string[][];
  let touched: number;

  beforeEach(() => {
    picker = new RolePickerComponent();
    changes = [];
    touched = 0;
    picker.registerOnChange(value => changes.push(value));
    picker.registerOnTouched(() => touched++);
  });

  it('shows the roles the form holds', () => {
    picker.writeValue([Role.CUSTOMER]);

    expect(picker.value).toEqual([Role.CUSTOMER]);
  });

  it('treats a missing value as no role', () => {
    picker.writeValue(null);

    expect(picker.value).toEqual([]);
  });

  it('adds and removes roles, telling the form each time', () => {
    picker.writeValue([Role.CUSTOMER]);

    picker.toggle(Role.ADMIN, true);
    picker.toggle(Role.CUSTOMER, false);

    expect(changes).toEqual([[Role.ADMIN, Role.CUSTOMER], [Role.ADMIN]]);
    expect(touched).toBe(2);
  });

  it('keeps one order, whatever order the boxes were ticked in', () => {
    picker.writeValue([]);

    picker.toggle(Role.CUSTOMER, true);
    picker.toggle(Role.ADMIN, true);

    expect(picker.value).toEqual([Role.ADMIN, Role.CUSTOMER]);
  });

  it('can be disabled by the form, e.g. while saving', () => {
    picker.setDisabledState(true);

    expect(picker.disabled).toBeTrue();
  });
});
