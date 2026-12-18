import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';
import { AdminOrderService } from '../../../../core/api/admin-order.service';
import { UserService } from '../../../../core/api/user.service';
import { LOCALE_PROVIDERS } from '../../../../core/locale';
import { Order } from '../../../../core/model/order';
import { Payment } from '../../../../core/model/payment';
import { User } from '../../../../core/model/user';
import { SharedModule } from '../../../../shared/shared.module';
import { AdminOrderComponent } from './admin-order.component';

const order: Order = {
  id: 'o1',
  customerId: 'c1',
  status: 'CONFIRMED',
  items: [{ productId: 'p1', productName: 'Mouse', unitPrice: 49.9, quantity: 2, subtotal: 99.8 }],
  total: 99.8,
  createdAt: '2026-12-14T15:00:00Z'
};

const payment: Payment = {
  orderId: 'o1',
  method: 'PIX',
  amount: 99.8,
  status: 'APPROVED',
  createdAt: '2026-12-14T15:01:00Z'
};

describe('AdminOrderComponent', () => {
  let service: jasmine.SpyObj<AdminOrderService>;
  let users: jasmine.SpyObj<UserService>;
  let fixture: ComponentFixture<AdminOrderComponent>;

  const page = () => fixture.nativeElement as HTMLElement;
  const text = (selector: string) => page().querySelector(selector)?.textContent?.trim().replace(/\s+/g, ' ');

  function create(): void {
    fixture = TestBed.createComponent(AdminOrderComponent);
    fixture.detectChanges();
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<AdminOrderService>('AdminOrderService', ['read', 'readPayment']);
    service.read.and.returnValue(of(order));
    service.readPayment.and.returnValue(of(payment));
    users = jasmine.createSpyObj<UserService>('UserService', {
      read: of([{ id: 'c1', username: 'ana', authorities: [] } as User])
    });
    TestBed.configureTestingModule({
      imports: [SharedModule, RouterTestingModule],
      declarations: [AdminOrderComponent],
      providers: [
        ...LOCALE_PROVIDERS,
        { provide: AdminOrderService, useValue: service },
        { provide: UserService, useValue: users },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'o1' }) } } }
      ]
    });
  });

  it('shows the order, who placed it, the timeline and the payment, and offers nothing to change', () => {
    create();

    expect(service.read).toHaveBeenCalledOnceWith('o1');
    expect(text('.name')).toBe('Mouse');
    expect(text('.amount')).toBe('R$ 99,80');
    expect(text('.id')).toContain('Cliente: ana');
    expect(text('.step.tone-success')).toBe('Confirmado');
    expect(text('.info dl')).toContain('Aprovado');
    expect(text('.info dl')).toContain('Pix');
    expect(page().querySelector('.pay, button:not([mat-button])')).toBeNull();
  });

  it('says there is no payment when the API has none', () => {
    service.readPayment.and.returnValue(of(undefined));
    create();

    expect(text('.info .detail')).toBe('Nenhum pagamento registrado');
  });

  it('keeps the order on screen when only the payment fails, and tries it again', () => {
    service.readPayment.and.returnValue(throwError(() => ({ status: 500 })));
    create();
    expect(text('.name')).toBe('Mouse');
    expect(text('.info .detail')).toContain('Não foi possível carregar o pagamento');

    service.readPayment.and.returnValue(of(payment));
    (page().querySelector('.info button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(text('.info dl')).toContain('Aprovado');
  });

  it('shows the customer id when the users could not be read', () => {
    users.read.and.returnValue(throwError(() => ({ status: 403 })));
    create();

    expect(text('.id')).toContain('Cliente: c1');
  });

  it('says when the order does not exist, and loads again', () => {
    const answer = new Subject<Order>();
    service.read.and.returnValue(answer);
    create();
    expect(page().querySelector('app-loading')).not.toBeNull();

    answer.error({ status: 404 });
    fixture.detectChanges();
    expect(text('app-error-state .message')).toBe('Não encontramos este pedido.');

    service.read.and.returnValue(of(order));
    (page().querySelector('app-error-state button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(text('.name')).toBe('Mouse');
  });

  it('gives up the requests when the page is left', () => {
    const answer = new Subject<Order>();
    service.read.and.returnValue(answer);
    create();
    fixture.destroy();

    expect(answer.observed).toBeFalse();
  });
});
