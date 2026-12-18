import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, map, Observable, of, shareReplay } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Category } from '../model/category';

/**
 * The categories a product can have, as the API lists them (GET /categories answers the keys only: the
 * words are in shared/labels). Read once. If the list cannot be read, the keys this app knows are used, so
 * the product form still works.
 */
@Injectable({
  providedIn: 'root'
})
export class CategoryService {
  private categories$?: Observable<Category[]>;

  constructor(private readonly http: HttpClient) {}

  read(): Observable<Category[]> {
    this.categories$ ??= this.http.get<Category[]>(`${environment.apiUrl}/categories`).pipe(
      map(keys => (keys.length > 0 ? keys : KNOWN)),
      // not kept: the next time the form opens, the API gets another chance
      catchError(() => {
        this.categories$ = undefined;
        return of(KNOWN);
      }),
      shareReplay(1)
    );
    return this.categories$;
  }
}

const KNOWN: Category[] = Object.values(Category);
