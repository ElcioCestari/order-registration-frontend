import { Injectable } from '@angular/core';
import { User } from '../model/user';
import { map, Observable, throwError } from 'rxjs';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { Credentials, SignUpRequest, UserCreateRequest, UserResponse, UserUpdateRequest } from './user-api';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * The value of the Authorization header for HTTP Basic. As UTF-8, which is how the API reads it: btoa alone
 * encodes "ç" as Latin-1, so the right password was refused, and throws on anything beyond, such as "€".
 */
export function basicAuthHeader(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  // btoa takes one character per byte
  return `Basic ${btoa(String.fromCharCode(...bytes))}`;
}

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private readonly baseUrl = `${environment.apiUrl}/users`;

  constructor(private readonly http: HttpClient, private readonly router: Router, private readonly auth: AuthService) {}

  login(credentials: Credentials): Observable<User> {
    return this.signIn(basicAuthHeader(credentials.username, credentials.password));
  }

  /**
   * Signs in again so the session matches the account after the user changed it: with new credentials
   * after a password change (the old ones now get 401), or the current ones to read the roles again.
   */
  refreshSession(authHeader?: string): Observable<User> {
    const header = authHeader ?? this.auth.session?.authHeader;
    // signed out meanwhile: nothing to renew
    return header ? this.signIn(header) : throwError(() => new Error('No session to refresh'));
  }

  private signIn(authHeader: string): Observable<User> {
    const headers = new HttpHeaders({ Authorization: authHeader });
    // The API reads the credentials from the header only; no body, so the password is not repeated
    // where logs, proxies and debugging tools would show it
    return this.http.post<UserResponse>(`${this.baseUrl}/login`, null, { headers }).pipe(
      map(result => {
        this.auth.start({ username: result.username, authorities: result.authorities, authHeader });
        return result;
      })
    );
  }

  logout() {
    this.auth.end();
    this.router.navigate(['/']);
  }

  /** Creates the visitor's own account, without signing in. */
  signUp(request: SignUpRequest): Observable<User> {
    return this.http.post<UserResponse>(`${this.baseUrl}/sign-up`, request);
  }

  save(request: UserCreateRequest): Observable<User> {
    return this.http.post<UserResponse>(this.baseUrl, request);
  }

  read(): Observable<User[]> {
    return this.http.get<UserResponse[]>(this.baseUrl);
  }

  delete(user: User): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${user.id}`);
  }

  update(id: string, request: UserUpdateRequest): Observable<User> {
    return this.http.put<UserResponse>(`${this.baseUrl}/${id}`, request);
  }

  readById(id: string): Observable<User> {
    return this.http.get<UserResponse>(`${this.baseUrl}/${id}`);
  }
}
