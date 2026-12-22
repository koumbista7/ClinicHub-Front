// src/app/services/token.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, tap, map, catchError } from 'rxjs';

import { Tokens } from '../models/auth.model';
import { environment } from '../../environnement/environnemnent';

@Injectable({
  providedIn: 'root'
})
export class TokenService {

  // Clés cohérentes avec AuthService
  private accessKey = 'access_token';  // Changé pour correspondre à AuthService
  private refreshKey = 'refresh_token'; // Changé pour correspondre à AuthService

  private apiUrl = `${environment.apiUrl}/auth`;

  constructor(
    private http: HttpClient
  ) {}

  private get storage(): Storage | null {
    if (
      typeof window !== 'undefined' &&
      typeof localStorage !== 'undefined'
    ) {
      return localStorage;
    }
    return null;
  }

  // ==========================
  // SAUVEGARDER LES TOKENS
  // ==========================

  setTokens(tokens: Tokens): void {
    const storage = this.storage;
    if (!storage) {
      console.warn('⚠️ Storage non disponible');
      return;
    }

    // Accepter les deux formats : accessToken ou access_token
    const accessToken = tokens.accessToken || (tokens as any).access_token;
    const refreshToken = tokens.refreshToken || (tokens as any).refresh_token;

    if (accessToken) {
      storage.setItem(this.accessKey, accessToken);
      console.log('✅ Access token sauvegardé');
    }

    if (refreshToken) {
      storage.setItem(this.refreshKey, refreshToken);
      console.log('✅ Refresh token sauvegardé');
    }
  }

  // ==========================
  // SUPPRIMER LES TOKENS
  // ==========================

  clear(): void {
    const storage = this.storage;
    if (!storage) {
      return;
    }

    storage.removeItem(this.accessKey);
    storage.removeItem(this.refreshKey);
    console.log('🗑️ Tokens supprimés');
  }

  // ==========================
  // RÉCUPÉRER LE TOKEN D'ACCÈS
  // ==========================

  getAccess(): string | null {
    const storage = this.storage;
    if (!storage) {
      return null;
    }
    return storage.getItem(this.accessKey);
  }

  // ==========================
  // RÉCUPÉRER LE REFRESH TOKEN
  // ==========================

  getRefresh(): string | null {
    const storage = this.storage;
    if (!storage) {
      return null;
    }
    return storage.getItem(this.refreshKey);
  }

  // ==========================
  // VÉRIFIER SI UN TOKEN EXISTE
  // ==========================

  hasToken(): boolean {
    return !!this.getAccess();
  }

  // ==========================
  // RAFRAÎCHIR LE TOKEN D'ACCÈS
  // ==========================

  refresh(): Observable<boolean> {
    const refreshToken = this.getRefresh();

    console.log('🔄 REFRESH TOKEN PRÉSENT :', !!refreshToken);

    if (!refreshToken) {
      console.error('❌ Aucun refresh token trouvé');
      return of(false);
    }

    return this.http
      .post<Tokens>(
        `${this.apiUrl}/refresh`,
        { refreshToken }
      )
      .pipe(
        tap((tokens) => {
          console.log('✅ NOUVEAUX TOKENS REÇUS');
          this.setTokens(tokens);
        }),
        map(() => true),
        catchError((error) => {
          console.error('❌ ERREUR REFRESH TOKEN :', error);
          // Si le refresh échoue, supprimer les tokens
          this.clear();
          return of(false);
        })
      );
  }

  // ==========================
  // DÉCODER LE TOKEN
  // ==========================

  decodeToken(token: string): any {
    try {
      const payload = token.split('.')[1];
      if (!payload) {
        return null;
      }
      const decoded = atob(payload);
      return JSON.parse(decoded);
    } catch (error) {
      console.error('❌ Erreur lors du décodage du token :', error);
      return null;
    }
  }

  // ==========================
  // RÉCUPÉRER LES INFORMATIONS DU TOKEN
  // ==========================

  getTokenInfo(): any {
    const token = this.getAccess();
    if (!token) {
      return null;
    }
    return this.decodeToken(token);
  }

  // ==========================
  // VÉRIFIER SI LE TOKEN EST EXPIRÉ
  // ==========================

  isTokenExpired(): boolean {
    const tokenInfo = this.getTokenInfo();
    if (!tokenInfo) {
      return true;
    }

    const exp = tokenInfo.exp;
    if (!exp) {
      return true;
    }

    // Convertir en millisecondes et comparer avec l'heure actuelle
    const expirationDate = new Date(exp * 1000);
    const now = new Date();
    
    // Ajouter une marge de sécurité de 30 secondes
    const safeExpiration = new Date(expirationDate.getTime() - 30000);
    
    return now > safeExpiration;
  }

  // ==========================
  // GETTERS AVEC ALIAS POUR COMPATIBILITÉ
  // ==========================

  getAccessToken(): string | null {
    return this.getAccess();
  }

  getRefreshToken(): string | null {
    return this.getRefresh();
  }

  // ==========================
  // MÉTHODE POUR DÉFINIR L'ACCESS TOKEN DIRECTEMENT
  // ==========================

  setAccessToken(token: string): void {
    const storage = this.storage;
    if (!storage) {
      console.warn('⚠️ Storage non disponible');
      return;
    }
    storage.setItem(this.accessKey, token);
    console.log('✅ Access token mis à jour');
  }

  // ==========================
  // MÉTHODE POUR DÉFINIR LE REFRESH TOKEN DIRECTEMENT
  // ==========================

  setRefreshToken(token: string): void {
    const storage = this.storage;
    if (!storage) {
      console.warn('⚠️ Storage non disponible');
      return;
    }
    storage.setItem(this.refreshKey, token);
    console.log('✅ Refresh token mis à jour');
  }
}