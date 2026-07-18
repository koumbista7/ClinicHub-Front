import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Tokens } from '../models/auth.model';
import { Observable, of, tap, map } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class TokenService {
  private accessKey = 'access_token';
  private refreshKey = 'refresh_token';

  constructor(private http: HttpClient) {}

  private get storage(): Storage | null {
    return typeof window !== 'undefined' && typeof localStorage !== 'undefined' ? localStorage : null;
  }

  setTokens(tokens: Tokens) {
    const storage = this.storage;
    if (!storage) return;
    if (tokens.accessToken) storage.setItem(this.accessKey, tokens.accessToken);
    if (tokens.refreshToken) storage.setItem(this.refreshKey, tokens.refreshToken);
  }

  clear() {
    const storage = this.storage;
    if (!storage) return;
    storage.removeItem(this.accessKey);
    storage.removeItem(this.refreshKey);
  }

  getAccess(): string | null {
    const storage = this.storage;
    return storage ? storage.getItem(this.accessKey) : null;
  }

  getRefresh(): string | null {
    const storage = this.storage;
    return storage ? storage.getItem(this.refreshKey) : null;
  }

  // Call backend to refresh tokens. Expects { accessToken, refreshToken }
  refresh(): Observable<boolean> {
    const refresh = this.getRefresh();
    if (!refresh) return of(false);
    return this.http.post<Tokens>('/api/auth/refresh', { refreshToken: refresh }).pipe(
      tap((t) => this.setTokens(t)),
      map(() => true),
    );
  }
}
