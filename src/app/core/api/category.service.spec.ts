import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { Category } from '../model/category';
import { CategoryService } from './category.service';
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';

const URL = `${environment.apiUrl}/categories`;

describe('CategoryService', () => {
  let service: CategoryService;
  let http: HttpTestingController;
  let read: Category[] | undefined;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [],
      providers: [provideHttpClient(withXhr(), withInterceptorsFromDi()), provideHttpClientTesting()]
    });
    service = TestBed.inject(CategoryService);
    http = TestBed.inject(HttpTestingController);
    read = undefined;
  });

  afterEach(() => http.verify());

  it('reads the keys from the API once, however many screens ask', () => {
    service.read().subscribe();
    service.read().subscribe(keys => (read = keys));
    http.expectOne(URL).flush(['ELETRONIC', 'NOT_DEFINED', 'FUTURE']);

    expect(read as string[]).toEqual(['ELETRONIC', 'NOT_DEFINED', 'FUTURE']);
    service.read().subscribe();
    http.expectNone(URL);
  });

  it('falls back to the keys it knows, and asks the API again next time', () => {
    service.read().subscribe(keys => (read = keys));
    http.expectOne(URL).flush({}, { status: 500, statusText: 'Error' });

    expect(read).toEqual([Category.ELETRONIC, Category.NOT_DEFINED]);
    service.read().subscribe();
    http.expectOne(URL).flush(['ELETRONIC']);
  });
});
