import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, fakeAsync, flush, TestBed, tick } from '@angular/core/testing';
import { MatButtonModule } from '@angular/material/button';
import { MatRippleModule } from '@angular/material/core';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { By } from '@angular/platform-browser';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { BehaviorSubject, map } from 'rxjs';
import { UserService } from '../../api/user.service';
import { CartStore } from '../../cart/cart.store';
import { Category } from '../../model/category';
import { Role } from '../../model/role';
import { AuthService } from '../../services/auth.service';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { TopbarComponent } from '../topbar/topbar.component';
import { NARROW_SCREEN, ShellComponent } from './shell.component';

@Component({
  template: '{{ text }}',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
class PageComponent {
  text = 'page';
}

describe('ShellComponent', () => {
  let narrow: BehaviorSubject<boolean>;
  let users: jasmine.SpyObj<UserService>;
  let fixture: ComponentFixture<ShellComponent>;
  let auth: AuthService;

  beforeEach(() => {
    sessionStorage.clear();
    narrow = new BehaviorSubject<boolean>(false);
    users = jasmine.createSpyObj<UserService>('UserService', ['logout']);
    TestBed.configureTestingModule({
      imports: [
        MatButtonModule,
        MatDividerModule,
        MatIconModule,
        MatMenuModule,
        MatRippleModule,
        MatSidenavModule,
        NoopAnimationsModule,
        RouterTestingModule.withRoutes([
          { path: '', component: PageComponent },
          { path: 'admin/products', component: PageComponent },
          { path: 'admin/users', component: PageComponent },
          { path: 'login', component: PageComponent, data: { bare: true } }
        ])
      ],
      declarations: [ShellComponent, TopbarComponent, SidebarComponent, PageComponent],
      providers: [
        {
          provide: BreakpointObserver,
          // the screen is as wide as the test says: the real observer would read Karma's browser window
          useValue: { observe: () => narrow.pipe(map((matches): BreakpointState => ({ matches, breakpoints: {} }))) }
        },
        { provide: UserService, useValue: users }
      ]
    });
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => sessionStorage.clear());

  function render(): void {
    fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();
  }

  const sidenav = () => fixture.debugElement.query(By.directive(MatSidenav)).componentInstance as MatSidenav;
  const text = (selector: string) =>
    fixture.debugElement
      .queryAll(By.css(selector))
      .map(element => (element.nativeElement as HTMLElement).textContent?.trim());
  const menuButton = () => fixture.debugElement.query(By.css('.menu-button'));

  function loginAs(...authorities: string[]): void {
    auth.start({ username: 'elcio.taira', authorities, authHeader: 'Basic x' });
  }

  it('watches the width only, so a phone held sideways also gets the drawer (B13)', () => {
    const observe = spyOn(TestBed.inject(BreakpointObserver), 'observe').and.callThrough();

    render();

    expect(observe).toHaveBeenCalledWith(NARROW_SCREEN);
  });

  describe('on a wide screen', () => {
    it('keeps the sidebar open beside the content, without a menu button', () => {
      loginAs(Role.ADMIN);
      render();

      expect(sidenav().mode).toBe('side');
      expect(sidenav().opened).toBeTrue();
      expect(menuButton()).toBeNull();
      expect(text('.group-label')).toEqual(['Administração']);
      expect(text('.item span')).toEqual(['Produtos', 'Usuários', 'Pedidos']);
    });

    it('shows a visitor no sidebar and an "Entrar" button', () => {
      render();

      expect(sidenav().opened).toBeFalse();
      expect(text('.topbar a[routerLink="/login"]')).toEqual(['Entrar']);
    });

    it('shows who is logged in, with initials and the role in words', () => {
      loginAs(Role.CUSTOMER);
      render();

      expect(text('.avatar')).toEqual(['ET']);
      expect(text('.user-name')).toEqual(['elcio.taira']);
      expect(text('.item span')).toEqual(['Catálogo', 'Carrinho', 'Meus pedidos']);
    });

    it('counts the units in the cart of a customer, up to 99', () => {
      loginAs(Role.CUSTOMER);
      render();
      const cart = TestBed.inject(CartStore);
      const link = () => fixture.debugElement.query(By.css('.cart')).nativeElement as HTMLElement;
      const badge = () => link().querySelector('.units')?.textContent?.trim();
      expect(link().getAttribute('aria-label')).toBe('Carrinho, 0 unidades');
      expect(badge()).toBeUndefined();

      cart.add({ id: 'p1', name: 'Mouse', unitPurchaseSale: 50, category: Category.ELETRONIC });
      fixture.detectChanges();
      expect(link().getAttribute('aria-label')).toBe('Carrinho, 1 unidade');
      expect(badge()).toBe('1');

      cart.setQuantity('p1', 100);
      fixture.detectChanges();
      expect(badge()).toBe('99+');
      expect(link().getAttribute('aria-label')).toBe('Carrinho, 100 unidades');
    });

    it('has no cart for an ADMIN, who does not buy', () => {
      loginAs(Role.ADMIN);
      render();

      expect(fixture.debugElement.query(By.css('.cart'))).toBeNull();
    });

    it('follows login and logout without a reload', () => {
      render();
      loginAs(Role.ADMIN);
      fixture.detectChanges();

      expect(sidenav().opened).toBeTrue();

      auth.end();
      fixture.detectChanges();

      expect(sidenav().opened).toBeFalse();
      expect(text('.item span')).toEqual([]);
    });
  });

  describe('on a page without the shell (data.bare)', () => {
    it('shows neither the topbar nor the sidebar, and brings them back on the next page', fakeAsync(() => {
      loginAs(Role.ADMIN);
      render();
      const router = TestBed.inject(Router);

      router.navigateByUrl('/login');
      tick();
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('app-topbar'))).toBeNull();
      expect(sidenav().opened).toBeFalse();

      router.navigateByUrl('/admin/products');
      tick();
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('app-topbar'))).not.toBeNull();
      expect(sidenav().opened).toBeTrue();
      flush();
    }));
  });

  describe('on a narrow screen', () => {
    beforeEach(() => {
      narrow.next(true);
      loginAs(Role.ADMIN);
      render();
    });

    it('turns the sidebar into a closed drawer opened by the menu button', () => {
      expect(sidenav().mode).toBe('over');
      expect(sidenav().opened).toBeFalse();

      menuButton().nativeElement.click();
      fixture.detectChanges();

      expect(sidenav().opened).toBeTrue();
    });

    it('closes the drawer after following a link', fakeAsync(() => {
      menuButton().nativeElement.click();
      fixture.detectChanges();

      fixture.debugElement.query(By.css('.item')).nativeElement.click();
      tick();
      fixture.detectChanges();

      expect(TestBed.inject(Router).url).toBe('/admin/products');
      expect(sidenav().opened).toBeFalse();
      // the ripple of the click and the drawer animation leave timers behind
      flush();
    }));

    it('switches back to the fixed sidebar when the screen widens', () => {
      narrow.next(false);
      fixture.detectChanges();

      expect(sidenav().mode).toBe('side');
      expect(sidenav().opened).toBeTrue();
    });
  });

  it('redraws the page when something arrives for it, such as an answer from the API', fakeAsync(() => {
    render();
    TestBed.inject(Router).navigateByUrl('/admin/users');
    flush();
    fixture.detectChanges();
    const page = fixture.debugElement.query(By.directive(PageComponent));

    // no click and nothing of the shell's own changed: only the page's state
    page.componentInstance.text = 'answered';
    fixture.detectChanges();

    expect(page.nativeElement.textContent).toBe('answered');
  }));
});
