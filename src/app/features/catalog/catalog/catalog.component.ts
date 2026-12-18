import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Component, ElementRef, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { catchError, combineLatest, map, Observable, of, startWith, Subject, switchMap, takeUntil, tap } from 'rxjs';
import { ORDER_PRODUCTS_MAX, ORDER_UNITS_MAX } from '../../../core/api/limits';
import { ProductService } from '../../../core/api/product.service';
import { CartStore } from '../../../core/cart/cart.store';
import { errorReason } from '../../../core/http/api-error';
import { Page } from '../../../core/model/page';
import { Product } from '../../../core/model/product';
import { Role } from '../../../core/model/role';
import { AuthService } from '../../../core/services/auth.service';
import { SnackbarService } from '../../../core/services/snackbar.service';

/** Fills the last row whether the grid has 1, 2, 3 or 4 columns. */
export const PAGE_SIZE = 12;

/** The orders offered: `id` goes in the page's address, `api` to the API. */
const SORTS = [
  { id: 'name', label: 'Nome (A–Z)', api: 'name' },
  { id: 'price-asc', label: 'Menor preço', api: 'unitPurchaseSale,asc,name' },
  { id: 'price-desc', label: 'Maior preço', api: 'unitPurchaseSale,desc,name' }
] as const;
type Sort = (typeof SORTS)[number];

// the API has no product pictures, so the category stands in for one
const CATEGORY_ICONS: Record<string, string> = { ELETRONIC: 'devices' };

/** What the address asks for. */
interface CatalogView {
  /** zero-based, like the API; the address counts from 1 */
  page: number;
  sort: Sort;
}

interface CatalogResult {
  view: CatalogView;
  page?: Page<Product>;
  error?: unknown;
}

/**
 * What is for sale, as a grid. The page and the order live in the address (?page=2&sort=price-asc) and
 * nowhere else: the controls only navigate, and the products follow the address. So the browser's back
 * button, a reload and a link sent to someone all show the same products.
 */
@Component({
  selector: 'app-catalog',
  templateUrl: './catalog.component.html',
  styleUrls: ['./catalog.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class CatalogComponent implements OnInit, OnDestroy {
  readonly PAGE_SIZE = PAGE_SIZE;
  readonly sorts = SORTS;

  products: Product[] = [];
  totalElements = 0;
  view: CatalogView = { page: 0, sort: SORTS[0] };
  /** A page is on its way. The products of the previous one stay until it arrives, under the loading bar. */
  loading = false;
  /** Why the page did not load. */
  loadError?: string;

  /** An ADMIN sees the catalog, but only a customer buys. */
  readonly canBuy = this.auth.hasAnyRole([Role.CUSTOMER]);
  /** Units in the cart, by product. */
  readonly inCart$ = this.cart.lines$.pipe(
    map(lines => new Map(lines.map(({ productId, quantity }) => [productId, quantity])))
  );

  /** The page of the products on screen, to know when they changed for another one. */
  private shownPage?: number;
  private readonly retries = new Subject<void>();
  private readonly destroyed = new Subject<void>();

  constructor(
    private readonly service: ProductService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly host: ElementRef<HTMLElement>,
    private readonly auth: AuthService,
    private readonly cart: CartStore,
    private readonly snackBar: SnackbarService,
    private readonly announcer: LiveAnnouncer
  ) {}

  ngOnInit(): void {
    combineLatest([this.route.queryParamMap.pipe(map(toView)), this.retries.pipe(startWith(undefined))])
      .pipe(
        tap(([view]) => {
          this.view = view;
          this.loading = true;
        }),
        // drops the request in flight: a late answer for an older page never replaces a newer one
        switchMap(([view]) => this.fetch(view)),
        takeUntil(this.destroyed)
      )
      .subscribe(result => this.show(result));
  }

  ngOnDestroy(): void {
    this.destroyed.next();
    this.destroyed.complete();
  }

  /** The API answered with no products at all: not while loading, and not after a failure. */
  get isEmpty(): boolean {
    return !this.loading && !this.loadError && this.products.length === 0;
  }

  iconOf(product: Product): string {
    return CATEGORY_ICONS[product.category] ?? 'category';
  }

  /** The grid is redrawn with every page; the cards of products that stay are kept. */
  byId(_index: number, product: Product): string {
    return product.id;
  }

  goToPage(event: PageEvent): void {
    this.navigate({ ...this.view, page: event.pageIndex });
  }

  /** From the first page: page 3 of one order has nothing to do with page 3 of another. */
  sortBy(sort: Sort): void {
    this.navigate({ page: 0, sort });
  }

  /** One unit at a time; the quantity is changed in the cart. */
  addToCart(product: Product): void {
    switch (this.cart.add(product)) {
      case 'added':
        // the numbers on the card and on the topbar show it; a snackbar would cover the topbar's
        this.announcer.announce(`${product.name} adicionado ao carrinho`);
        break;
      case 'too-many-products':
        this.snackBar.show(`O carrinho aceita até ${ORDER_PRODUCTS_MAX} produtos diferentes`, false);
        break;
      case 'too-many-units':
        this.snackBar.show(`O carrinho aceita até ${ORDER_UNITS_MAX} unidades de cada produto`, false);
        break;
    }
  }

  retry(): void {
    this.retries.next();
  }

  /** An error becomes a value here, inside the switchMap: one that reached the outer stream would end it. */
  private fetch(view: CatalogView): Observable<CatalogResult> {
    return this.service.readCatalog(PAGE_SIZE, view.page, view.sort.api).pipe(
      map((page): CatalogResult => ({ view, page })),
      catchError(error => of<CatalogResult>({ view, error }))
    );
  }

  private show({ view, page, error }: CatalogResult): void {
    if (page && page.empty && page.totalElements > 0) {
      // past the end: an old link, or products that left the catalog. Replaces the address, or the back
      // button would return to the page that does not exist, and from there to here again
      this.navigate({ ...view, page: page.totalPages - 1 }, true);
      return;
    }
    this.loading = false;
    this.loadError = page ? undefined : errorReason(error);
    this.products = page?.content ?? [];
    this.totalElements = page?.totalElements ?? this.totalElements;
    if (this.shownPage !== undefined && this.shownPage !== view.page) {
      // the paginator is below the grid: without this the next page would open at its end
      this.host.nativeElement.scrollIntoView();
    }
    this.shownPage = view.page;
  }

  private navigate({ page, sort }: CatalogView, replaceUrl = false): void {
    this.router.navigate([], {
      relativeTo: this.route,
      // null leaves the default out of the address
      queryParams: { page: page > 0 ? page + 1 : null, sort: sort === SORTS[0] ? null : sort.id },
      replaceUrl
    });
  }
}

/** Anyone can edit the address: what it does not make sense of is the first page, by name. */
function toView(params: ParamMap): CatalogView {
  const page = params.get('page') ?? '';
  return {
    page: /^[1-9]\d{0,5}$/.test(page) ? Number(page) - 1 : 0,
    sort: SORTS.find(sort => sort.id === params.get('sort')) ?? SORTS[0]
  };
}
