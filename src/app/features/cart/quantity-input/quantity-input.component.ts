import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';

/** How many units, from 1 to `max`: typed, or one at a time with the buttons. */
@Component({
  selector: 'app-quantity-input',
  templateUrl: './quantity-input.component.html',
  styleUrls: ['./quantity-input.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false
})
export class QuantityInputComponent {
  @Input() value = 1;
  @Input() max = 1;
  @Input() disabled = false;
  /** Of what, for screen readers: the page has one of these per product. */
  @Input() product = '';
  @Output() readonly valueChange = new EventEmitter<number>();

  /** When the typing ends: while it goes on, the field is often empty or half a number. */
  typed(field: HTMLInputElement): void {
    const typed = Number(field.value);
    const quantity = field.value === '' || !Number.isInteger(typed) ? this.value : this.limit(typed);
    // by hand: with the same value as before, the binding has nothing to update and the typed text would stay
    field.value = String(quantity);
    this.change(quantity);
  }

  step(difference: number): void {
    this.change(this.limit(this.value + difference));
  }

  private limit(quantity: number): number {
    return Math.min(Math.max(quantity, 1), this.max);
  }

  private change(quantity: number): void {
    if (quantity !== this.value) {
      this.valueChange.emit(quantity);
    }
  }
}
