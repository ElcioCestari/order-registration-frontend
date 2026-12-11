import { Injectable } from '@angular/core';
import { UserSystem } from '../../core/model/user-system';
import { map, Observable } from 'rxjs';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { UserSystemUpdateDto } from '../user-update/user-system-update.dto';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

/** The value of the Authorization header for HTTP Basic. */
export function basicAuthHeader(username: string, password: string): string {
  return `Basic ${btoa(`${username}:${password}`)}`;
}

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private readonly baseUrl = `${environment.apiUrl}/users`;

  constructor(
    private readonly http: HttpClient,
    private readonly router: Router,
    private readonly auth: AuthService
  ) {}

  login(user: UserSystem): Observable<UserSystem> {
    return this.signIn(basicAuthHeader(user.username, user.password));
  }

  /**
   * Signs in again so the session matches the account after the user changed it: with new credentials
   * after a password change (the old ones now get 401), or the current ones to read the roles again.
   */
  refreshSession(authHeader?: string): Observable<UserSystem> {
    return this.signIn(authHeader ?? this.auth.session!.authHeader);
  }

  private signIn(authHeader: string): Observable<UserSystem> {
    const headers = new HttpHeaders({ Authorization: authHeader });
    // The API reads the credentials from the header only; no body, so the password is not repeated
    // where logs, proxies and debugging tools would show it
    return this.http.post<UserSystem>(`${this.baseUrl}/login`, null, { headers }).pipe(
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

  save(user: UserSystem): Observable<UserSystem> {
    return this.http.post<UserSystem>(`${this.baseUrl}`, user);
  }

  read(): Observable<UserSystem[]> {
    return this.http.get<UserSystem[]>(`${this.baseUrl}`);
  }

  delete(userSystem: UserSystem): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/${userSystem.id}`);
  }

  update(userSystem: UserSystemUpdateDto): Observable<any> {
    return this.http.put<any>(`${this.baseUrl}/${userSystem.id}`, userSystem);
  }

  readById(id: string): Observable<UserSystem> {
    return this.http.get<UserSystem>(`${this.baseUrl}/${id}`);
  }
}
