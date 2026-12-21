import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { of, Subject } from 'rxjs';
import { OrderService } from '../../../core/api/order.service';
import { LOCALE_PROVIDERS } from '../../../core/locale';
import { Order } from '../../../core/model/order';
import { Page } from '../../../core/model/page';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { SharedModule } from '../../../shared/shared.module';
import { OrdersComponent, shortId } from './orders.component';

const order = (id: string, status: Order['status'], quantities: number[]): Order => ({
  id,
  status,
  items: quantities.map((quantity, i) => ({
    productId: `p${i}`,
    productName: `Produto ${i}`,
    unitPrice: 10,
    quantity,
    subtotal: 10 * quantity
  })),
  total: 10 * quantities.reduce((a, b) => a + b, 0),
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

describe('OrdersComponent', () => {
  let service: jasmine.SpyObj<OrderService>;
  let snackbar: jasmine.SpyObj<SnackbarService>;
  let fixture: ComponentFixture<OrdersComponent>;

  const page = () => fixture.nativeElement as HTMLElement;
  const text = (selector: string) => page().querySelector(selector)?.textContent?.trim().replace(/\s+/g, ' ');

  function create(): void {
    fixture = TestBed.createComponent(OrdersComponent);
    fixture.detectChanges();
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<OrderService>('OrderService', ['readPage']);
    snackbar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show']);
    TestBed.configureTestingModule({
      imports: [SharedModule, RouterTestingModule],
      declarations: [OrdersComponent],
      providers: [
        ...LOCALE_PROVIDERS,
        { provide: OrderService, useValue: service },
        { provide: SnackbarService, useValue: snackbar }
      ]
    });
  });

  it('keeps the table in a box that scrolls, so a narrow page never scrolls sideways', () => {
    TestBed.overrideProvider(BreakpointObserver, {
      useValue: { observe: () => of({ matches: false } as BreakpointState) }
    });
    service.readPage.and.returnValue(of(pageOf([order('abcdef12-3456', 'CONFIRMED', [2, 1])])));
    create();

    const box = page().querySelector('div.table-scroll');
    expect(box?.querySelector('table')).not.toBeNull();
  });

  it('shows the orders as cards, not as a table, below 600 px', () => {
    TestBed.overrideProvider(BreakpointObserver, {
      useValue: { observe: () => of({ matches: true } as BreakpointState) }
    });
    service.readPage.and.returnValue(of(pageOf([order('abcdef12-3456', 'CONFIRMED', [2, 1])])));
    create();

    expect(page().querySelector('table')).toBeNull();
    const cards = page().querySelectorAll('li.order-card');
    expect(cards.length).toBe(1);
    const card = cards[0].textContent?.replace(/\s+/g, ' ') ?? '';
    expect(card).toContain(shortId('abcdef12-3456'));
    expect(card).toContain('3 itens');
    expect(card).toContain('30,00');
    expect(cards[0].querySelector('app-status-badge')).not.toBeNull();
    expect(cards[0].querySelector('a')?.getAttribute('href')).toBe('/orders/abcdef12-3456');
  });

  it('lists the orders with the short number, the units, the total and the status', () => {
    service.readPage.and.returnValue(of(pageOf([order('abcdef12-3456', 'CONFIRMED', [2, 1])])));
    create();

    expect(service.readPage).toHaveBeenCalledOnceWith(0, 10);
    const cells = Array.from(page().querySelectorAll('tr.mat-mdc-row td')).map(td =>
      td.textContent?.trim().replace(/\s/g, ' ')
    );
    expect(cells[1]).toContain('abcdef12');
    expect(cells.slice(2, 4)).toEqual(['3', 'R$ 30,00'.replace(/\s/g, ' ')]);
    expect(cells[4]).toContain('Confirmado');
    expect(page().querySelector('a.number')?.getAttribute('href')).toBe('/orders/abcdef12-3456');
  });

  it('shows the first characters of the id as the number', () => {
    expect(shortId('abcdef12-3456')).toBe('abcdef12');
  });

  it('says when there are no orders yet', () => {
    service.readPage.and.returnValue(of(pageOf([])));
    create();

    expect(text('app-empty-state')).toContain('Você ainda não fez pedidos');
    expect(page().querySelector('table')).toBeNull();
  });

  it('shows a loading state, then the error with a way to try again', () => {
    const answer = new Subject<Page<Order>>();
    service.readPage.and.returnValue(answer);
    create();
    expect(page().querySelector('app-loading')).not.toBeNull();

    answer.error({ status: 500 });
    fixture.detectChanges();
    expect(page().querySelector('app-error-state')).not.toBeNull();

    service.readPage.and.returnValue(of(pageOf([order('o1', 'EXPIRED', [1])])));
    (page().querySelector('app-error-state button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page().querySelector('app-error-state')).toBeNull();
    expect(page().querySelectorAll('tr.mat-mdc-row').length).toBe(1);
  });

  it('pages only when there is more than a page', () => {
    service.readPage.and.returnValue(of(pageOf([order('o1', 'EXPIRED', [1])])));
    create();
    expect(page().querySelector('mat-paginator')).toBeNull();

    service.readPage.and.returnValue(of(pageOf([order('o2', 'EXPIRED', [1])], 25, 1)));
    fixture.componentInstance.load(1);
    fixture.detectChanges();
    expect(page().querySelector('mat-paginator')).not.toBeNull();
    expect(service.readPage).toHaveBeenCalledWith(1, 10);
  });

  it('copies the whole id', async () => {
    service.readPage.and.returnValue(of(pageOf([order('abcdef12-3456', 'CONFIRMED', [1])])));
    const write = spyOn(navigator.clipboard, 'writeText').and.resolveTo();
    create();

    (page().querySelector('button.copy') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(write).toHaveBeenCalledOnceWith('abcdef12-3456');
    expect(snackbar.show).toHaveBeenCalledWith('Número do pedido copiado');
  });

  it('gives up the request when the page is left', () => {
    const answer = new Subject<Page<Order>>();
    service.readPage.and.returnValue(answer);
    create();
    fixture.destroy();

    expect(answer.observed).toBeFalse();
  });
});
