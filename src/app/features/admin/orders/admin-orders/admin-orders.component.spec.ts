import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, Subject, throwError } from 'rxjs';
import { AdminOrderService } from '../../../../core/api/admin-order.service';
import { UserService } from '../../../../core/api/user.service';
import { LOCALE_PROVIDERS } from '../../../../core/locale';
import { Order } from '../../../../core/model/order';
import { Page } from '../../../../core/model/page';
import { User } from '../../../../core/model/user';
import { SharedModule } from '../../../../shared/shared.module';
import { AdminOrdersComponent } from './admin-orders.component';

const order = (id: string, customerId: string, status: Order['status'] = 'CONFIRMED'): Order => ({
  id,
  customerId,
  status,
  items: [],
  total: 30,
  createdAt: '2026-12-14T15:00:00Z'
});

const pageOf = (content: Order[], totalElements = content.length, number = 0): Page<Order> => ({
  content,
  totalElements,
  totalPages: Math.ceil(totalElements / 10),
  number,
  size: 10,
  first: number === 0,
  last: true,
  empty: content.length === 0
});

describe('AdminOrdersComponent', () => {
  let service: jasmine.SpyObj<AdminOrderService>;
  let users: jasmine.SpyObj<UserService>;
  let fixture: ComponentFixture<AdminOrdersComponent>;

  const page = () => fixture.nativeElement as HTMLElement;
  const text = (selector: string) => page().querySelector(selector)?.textContent?.trim().replace(/\s+/g, ' ');
  const chips = () => Array.from(page().querySelectorAll<HTMLButtonElement>('.chip'));

  function create(): void {
    fixture = TestBed.createComponent(AdminOrdersComponent);
    fixture.detectChanges();
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<AdminOrderService>('AdminOrderService', ['readPage']);
    service.readPage.and.returnValue(of(pageOf([order('abcdef12-0', 'c1')])));
    users = jasmine.createSpyObj<UserService>('UserService', {
      read: of([{ id: 'c1', username: 'ana', authorities: [] } as User])
    });
    TestBed.configureTestingModule({
      imports: [SharedModule, RouterTestingModule, NoopAnimationsModule],
      declarations: [AdminOrdersComponent],
      providers: [
        ...LOCALE_PROVIDERS,
        { provide: AdminOrderService, useValue: service },
        { provide: UserService, useValue: users }
      ]
    });
  });

  it('keeps the table in a box that scrolls, so a narrow page never scrolls sideways', () => {
    TestBed.overrideProvider(BreakpointObserver, {
      useValue: { observe: () => of({ matches: false } as BreakpointState) }
    });
    create();

    const box = page().querySelector('div.table-scroll');
    expect(box?.querySelector('table')).not.toBeNull();
  });

  it('shows the orders as cards, not as a table, below 600 px', () => {
    TestBed.overrideProvider(BreakpointObserver, {
      useValue: { observe: () => of({ matches: true } as BreakpointState) }
    });
    service.readPage.and.returnValue(of(pageOf([order('abcdef12-0', 'c1')])));
    create();

    expect(page().querySelector('table')).toBeNull();
    const cards = page().querySelectorAll('li.order-card');
    expect(cards.length).toBe(1);
    expect(cards[0].textContent).toContain('30,00');
    expect(cards[0].querySelector('app-status-badge')).not.toBeNull();
    expect(cards[0].querySelector('a')?.getAttribute('href')).toBe('/admin/orders/abcdef12-0');
  });

  it('lists every customer’s orders with who placed them', () => {
    create();

    expect(service.readPage).toHaveBeenCalledOnceWith(0, 10, { status: undefined, customerId: undefined });
    const cells = Array.from(page().querySelectorAll('tr.mat-mdc-row td')).map(td => td.textContent?.trim());
    expect(cells[1]).toBe('abcdef12');
    expect(cells[2]).toBe('ana');
    expect(page().querySelector('a.number')?.getAttribute('href')).toBe('/admin/orders/abcdef12-0');
  });

  it('shows the short id of the customer when the users could not be read, and no customer filter', () => {
    users.read.and.returnValue(throwError(() => ({ status: 500 })));
    service.readPage.and.returnValue(of(pageOf([order('o1', 'c1234567-89')])));
    create();

    expect(page().querySelectorAll('tr.mat-mdc-row td')[2].textContent?.trim()).toBe('c1234567');
    expect(page().querySelector('mat-form-field')).toBeNull();
  });

  it('filters by status, back from the first page, and says which one is chosen', () => {
    create();
    service.readPage.calls.reset();
    chips()[2].click();
    fixture.detectChanges();

    expect(service.readPage).toHaveBeenCalledOnceWith(0, 10, { status: 'CONFIRMED', customerId: undefined });
    expect(chips().map(chip => chip.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'true',
      'false',
      'false'
    ]);
    expect(chips().map(chip => chip.textContent?.trim())).toEqual([
      'Todos',
      'Aguardando pagamento',
      'Confirmado',
      'Pagamento recusado',
      'Expirado'
    ]);
  });

  it('opens already filtered when the URL says which status, as the home’s indicators do', () => {
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { queryParamMap: convertToParamMap({ status: 'EXPIRED' }) } }
    });
    create();

    expect(service.readPage).toHaveBeenCalledOnceWith(0, 10, { status: 'EXPIRED', customerId: undefined });
    expect(chips().map(chip => chip.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'false',
      'false',
      'true'
    ]);
  });

  it('ignores a status in the URL that it does not know', () => {
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { queryParamMap: convertToParamMap({ status: 'NOPE' }) } }
    });
    create();

    expect(service.readPage).toHaveBeenCalledOnceWith(0, 10, { status: undefined, customerId: undefined });
  });

  it('filters by customer, keeping the status', () => {
    create();
    chips()[1].click();
    service.readPage.calls.reset();
    fixture.componentInstance.filterByCustomer('c1');

    expect(service.readPage).toHaveBeenCalledOnceWith(0, 10, { status: 'PENDING_PAYMENT', customerId: 'c1' });
  });

  it('says so when nothing matches, and asks to drop the filters only when there are some', () => {
    service.readPage.and.returnValue(of(pageOf([])));
    create();
    expect(text('app-empty-state')).toContain('Ainda não há pedidos');

    chips()[3].click();
    fixture.detectChanges();
    expect(text('app-empty-state')).toContain('Nenhum pedido com esses filtros');
  });

  it('shows the error and reads the same page again on retry', () => {
    const answer = new Subject<Page<Order>>();
    service.readPage.and.returnValue(answer);
    create();
    expect(page().querySelector('app-loading')).not.toBeNull();

    answer.error({ status: 500 });
    fixture.detectChanges();
    service.readPage.and.returnValue(of(pageOf([order('o1', 'c1')])));
    (page().querySelector('app-error-state button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(page().querySelector('app-error-state')).toBeNull();
    expect(page().querySelectorAll('tr.mat-mdc-row').length).toBe(1);
  });

  it('pages only when there is more than a page', () => {
    create();
    expect(page().querySelector('mat-paginator')).toBeNull();

    service.readPage.and.returnValue(of(pageOf([order('o2', 'c1')], 25, 1)));
    fixture.componentInstance.load(1);
    fixture.detectChanges();
    expect(page().querySelector('mat-paginator')).not.toBeNull();
  });
});
