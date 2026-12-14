import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconModule } from '@angular/material/icon';
import { QuantityInputComponent } from './quantity-input.component';

describe('QuantityInputComponent', () => {
  let fixture: ComponentFixture<QuantityInputComponent>;
  let emitted: number[];

  const field = () => fixture.nativeElement.querySelector('input') as HTMLInputElement;
  const [less, more] = ['Diminuir', 'Aumentar'].map(
    label => () => fixture.nativeElement.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement
  );

  function open(value: number, disabled = false): void {
    fixture = TestBed.createComponent(QuantityInputComponent);
    Object.assign(fixture.componentInstance, { value, max: 999, disabled });
    emitted = [];
    fixture.componentInstance.valueChange.subscribe(quantity => emitted.push(quantity));
    fixture.detectChanges();
  }

  function type(text: string): void {
    field().value = text;
    field().dispatchEvent(new Event('change'));
  }

  beforeEach(() =>
    TestBed.configureTestingModule({ imports: [MatIconModule], declarations: [QuantityInputComponent] })
  );

  it('goes up and down by one', () => {
    open(5);
    more().click();
    less().click();

    expect(emitted).toEqual([6, 4]);
  });

  it('stops at 1 and at the limit', () => {
    open(1);
    expect(less().disabled).toBeTrue();
    expect(more().disabled).toBeFalse();

    open(999);
    expect(less().disabled).toBeFalse();
    expect(more().disabled).toBeTrue();
  });

  it('can be disabled as a whole', () => {
    open(5, true);

    expect([less(), more(), field()].map(control => control.disabled)).toEqual([true, true, true]);
  });

  it('takes a typed number', () => {
    open(5);
    type('12');

    expect(emitted).toEqual([12]);
  });

  it('brings a number out of the range to the nearest end', () => {
    open(5);
    type('5000');
    expect(field().value).toBe('999');
    type('0');
    expect(field().value).toBe('1');

    expect(emitted).toEqual([999, 1]);
  });

  it('puts the quantity back when what was typed is not one', () => {
    open(5);
    ['', '1.5'].forEach(invalid => {
      type(invalid);
      expect(field().value).toBe('5');
    });

    expect(emitted).toEqual([]);
  });
});
