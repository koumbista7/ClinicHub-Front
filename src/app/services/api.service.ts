import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, throwError, catchError, switchMap } from 'rxjs';
import { TokenService } from './token.service';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private base = '/api';

  constructor(private http: HttpClient, private tokenService: TokenService) {}

  private options(withToken = true): { headers?: HttpHeaders; params?: any } {
    const opts: { headers?: HttpHeaders; params?: any } = {};
    if (withToken) {
      const token = this.tokenService.getAccess();
      if (token) opts.headers = new HttpHeaders({ Authorization: `Bearer ${token}` });
    }
    return opts;
  }

  get<T>(path: string, params?: any): Observable<T> {
    const options = this.options(true);
    if (params) options.params = params;
    return this.http.get<T>(`${this.base}${path}`, options).pipe(
      catchError((err) => this.handle401(err, () => this.http.get<T>(`${this.base}${path}`, this.options(true)))),
    );
  }

  post<T>(path: string, body: any): Observable<T> {
    return this.http.post<T>(`${this.base}${path}`, body, this.options(true)).pipe(
      catchError((err) => this.handle401(err, () => this.http.post<T>(`${this.base}${path}`, body, this.options(true)))),
    );
  }

  put<T>(path: string, body: any): Observable<T> {
    return this.http.put<T>(`${this.base}${path}`, body, this.options(true)).pipe(
      catchError((err) => this.handle401(err, () => this.http.put<T>(`${this.base}${path}`, body, this.options(true)))),
    );
  }

  delete<T>(path: string): Observable<T> {
    return this.http.delete<T>(`${this.base}${path}`, this.options(true)).pipe(
      catchError((err) => this.handle401(err, () => this.http.delete<T>(`${this.base}${path}`, this.options(true)))),
    );
  }

  private handle401<T>(err: any, retryFn: () => Observable<T>): Observable<T> {
    if (err?.status === 401) {
      return this.tokenService.refresh().pipe(
        switchMap((ok) => {
          if (ok) return retryFn();
          return throwError(() => err);
        }),
      );
    }
    return throwError(() => err);
  }
}
