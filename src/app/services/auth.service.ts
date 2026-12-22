import {
  Injectable,
  Inject,
  PLATFORM_ID
} from '@angular/core';

import {
  isPlatformBrowser
} from '@angular/common';

import {
  HttpClient,
  HttpHeaders
} from '@angular/common/http';

import {
  Observable,
  tap,
  BehaviorSubject,
  throwError,
  EMPTY
} from 'rxjs';

import {
  catchError
} from 'rxjs/operators';

import {
  environment
} from '../../environnement/environnemnent';

import {
  TokenService
} from './token.service';

import {
  LoginPayload,
  LoginResponse,
  User
} from '../models/auth.model';


@Injectable({
  providedIn: 'root'
})
export class AuthService {


  // ==========================================
  // VARIABLES
  // ==========================================

  private apiUrl =
    `${environment.apiUrl}/auth`;

  private userKey =
    'auth_user';

  private currentUserSubject =
    new BehaviorSubject<any>(null);

  currentUser$ =
    this.currentUserSubject.asObservable();

  private isBrowser: boolean;


  // ==========================================
  // CONSTRUCTEUR
  // ==========================================

  constructor(
    private http: HttpClient,

    private tokenService: TokenService,

    @Inject(PLATFORM_ID)
    private platformId: Object
  ) {

    this.isBrowser =
      isPlatformBrowser(this.platformId);

    /*
     * Charger localStorage uniquement
     * dans le navigateur.
     */

    if (this.isBrowser) {

      this.loadUserFromStorage();

    }

  }


  // ==========================================
  // STORAGE SÉCURISÉ
  // ==========================================

  private get storage(): Storage | null {

    if (!this.isBrowser) {
      return null;
    }

    return localStorage;

  }


  // ==========================================
  // CHARGER UTILISATEUR DEPUIS STORAGE
  // ==========================================

  private loadUserFromStorage(): void {

    if (!this.isBrowser) {
      return;
    }

    const storage =
      this.storage;

    if (!storage) {
      return;
    }

    const userJson =
      storage.getItem(this.userKey);

    if (!userJson) {
      return;
    }

    try {

      const user =
        JSON.parse(userJson);

      this.currentUserSubject.next(user);

      console.log(
        '✅ UTILISATEUR CHARGÉ :',
        user
      );

    } catch (error) {

      console.error(
        'Erreur chargement utilisateur :',
        error
      );

      storage.removeItem(
        this.userKey
      );

    }

  }


  // ==========================================
  // CONNEXION
  // ==========================================

  login(
    payload: LoginPayload
  ): Observable<LoginResponse> {

    return this.http.post<LoginResponse>(
      `${this.apiUrl}/login`,
      payload
    ).pipe(

      tap((res) => {

        console.log(
          '🔐 LOGIN RESPONSE :',
          res
        );


        // ================================
        // SAUVEGARDER LES TOKENS
        // ================================

        if (res.accessToken) {

          this.tokenService.setTokens({

            accessToken:
              res.accessToken,

            refreshToken:
              res.refreshToken

          });

        }


        // ================================
        // SAUVEGARDER UTILISATEUR
        // ================================

        if (
          this.isBrowser &&
          this.storage &&
          res.user
        ) {

          this.storage.setItem(
            this.userKey,
            JSON.stringify(res.user)
          );

          this.currentUserSubject.next(
            res.user
          );

          console.log(
            '✅ UTILISATEUR SAUVEGARDÉ :',
            res.user
          );

        }

      }),

      catchError(
        this.handleError
      )

    );

  }


  // ==========================================
  // RÉCUPÉRER PROFIL
  // ==========================================

  getProfile(): Observable<any> {

    /*
     * TRÈS IMPORTANT :
     *
     * Pendant SSR, il n'y a pas de localStorage
     * et donc pas de token.
     *
     * On ne fait donc aucune requête.
     */

    if (!this.isBrowser) {

      return EMPTY;

    }


    const token =
      this.tokenService.getAccessToken();


    // ================================
    // PAS DE TOKEN
    // ================================

    if (!token) {

      console.warn(
        '⚠️ Aucun token trouvé'
      );

      return throwError(
        () =>
          new Error('No token found')
      );

    }


    // ================================
    // HEADERS
    // ================================

    const headers =
      new HttpHeaders({

        Authorization:
          `Bearer ${token}`

      });


    // ================================
    // REQUÊTE PROFIL
    // ================================

    return this.http.get(

      `${this.environmentApiUrl}/profile`,

      {
        headers
      }

    ).pipe(

      tap((user: any) => {

        if (user) {

          this.setCurrentUser(
            user
          );

        }

      }),

      catchError((error) => {

        if (error.status === 401) {

          console.warn(
            '⚠️ Token invalide ou expiré'
          );

          this.clearLocalSession();

        }

        return throwError(
          () => error
        );

      })

    );

  }


  // ==========================================
  // URL API AUTH
  // ==========================================

  private get environmentApiUrl(): string {

    return `${environment.apiUrl}/auth`;

  }


  // ==========================================
  // DÉCONNEXION
  // ==========================================

  logout(): Observable<any> {

    /*
     * Si SSR :
     * aucune déconnexion HTTP.
     */

    if (!this.isBrowser) {

      return EMPTY;

    }


    const user =
      this.me();

    const refreshToken =
      this.tokenService.getRefreshToken();


    // ================================
    // PAS DE REFRESH TOKEN
    // ================================

    if (!refreshToken) {

      this.clearLocalSession();

      return new Observable(
        observer => {

          observer.next({
            success: true
          });

          observer.complete();

        }
      );

    }


    // ================================
    // LOGOUT SERVEUR
    // ================================

    return this.http.post(

      `${this.apiUrl}/logout`,

      {
        userId:
          user?._id,

        refreshToken:
          refreshToken
      }

    ).pipe(

      tap(() => {

        this.clearLocalSession();

        console.log(
          '👋 UTILISATEUR DÉCONNECTÉ'
        );

      }),

      catchError(() => {

        this.clearLocalSession();

        return new Observable(
          observer => {

            observer.next({
              success: true
            });

            observer.complete();

          }
        );

      })

    );

  }


  // ==========================================
  // NETTOYER SESSION
  // ==========================================

  private clearLocalSession(): void {

    this.tokenService.clear();

    if (this.storage) {

      this.storage.removeItem(
        this.userKey
      );

      /*
       * Supprimer également les anciennes
       * valeurs utilisées par le Dashboard.
       */

      this.storage.removeItem(
        'user_nom'
      );

      this.storage.removeItem(
        'user_prenom'
      );

    }

    this.currentUserSubject.next(
      null
    );

  }


  // ==========================================
  // MOT DE PASSE OUBLIÉ
  // ==========================================

  forgotPassword(
    email: string
  ): Observable<any> {

    return this.http.post(

      `${this.apiUrl}/forgot-password`,

      {
        email
      }

    ).pipe(

      catchError(
        this.handleError
      )

    );

  }


  // ==========================================
  // RESET PASSWORD
  // ==========================================

  resetPassword(
    data: any
  ): Observable<any> {

    return this.http.post(

      `${this.apiUrl}/reset-password`,

      data

    ).pipe(

      catchError(
        this.handleError
      )

    );

  }


  // ==========================================
  // UTILISATEUR CONNECTÉ
  // ==========================================

  me(): User | null {

    if (!this.isBrowser) {

      return null;

    }


    const storage =
      this.storage;

    if (!storage) {

      return null;

    }


    const user =
      storage.getItem(
        this.userKey
      );


    if (!user) {

      return null;

    }


    try {

      return JSON.parse(user);

    } catch (e) {

      console.error(
        'Erreur parsing utilisateur :',
        e
      );

      storage.removeItem(
        this.userKey
      );

      return null;

    }

  }


  // ==========================================
  // GET CURRENT USER
  // ==========================================

  getCurrentUser(): any {

    const cachedUser =
      this.currentUserSubject.value;


    if (cachedUser) {

      return cachedUser;

    }


    if (!this.isBrowser) {

      return null;

    }


    const user =
      this.me();


    if (user) {

      this.currentUserSubject.next(
        user
      );

      return user;

    }


    return null;

  }


  // ==========================================
  // ID UTILISATEUR
  // ==========================================

  getUserId(): string | null {

    const user =
      this.getCurrentUser();


    if (user) {

      return (
        user._id ||
        user.id ||
        null
      );

    }


    return null;

  }


  // ==========================================
  // DÉFINIR UTILISATEUR
  // ==========================================

  setCurrentUser(
    user: any
  ): void {

    if (!user) {

      this.currentUserSubject.next(
        null
      );

      if (this.storage) {

        this.storage.removeItem(
          this.userKey
        );

      }

      return;

    }


    this.currentUserSubject.next(
      user
    );


    if (this.storage) {

      this.storage.setItem(

        this.userKey,

        JSON.stringify(user)

      );

    }


    console.log(
      '🔄 UTILISATEUR MIS À JOUR :',
      user
    );

  }


  // ==========================================
  // AUTHENTIFICATION
  // ==========================================

  isAuthenticated(): boolean {

    if (!this.isBrowser) {

      return false;

    }

    return (

      !!this.getCurrentUser() &&

      this.tokenService.hasToken() &&

      !this.tokenService.isTokenExpired()

    );

  }


  // ==========================================
  // ROLE
  // ==========================================

  getUserRole(): string | null {

    const user =
      this.getCurrentUser();

    return user
      ? user.role
      : null;

  }


  // ==========================================
  // PATIENT
  // ==========================================

  isPatient(): boolean {

    const user =
      this.getCurrentUser();

    if (!user) {
      return false;
    }

    const role =
      (user.role || '').toLowerCase();

    return role === 'patient';

  }


  // ==========================================
  // MÉDECIN
  // ==========================================

  isMedecin(): boolean {

    const user =
      this.getCurrentUser();

    if (!user) {
      return false;
    }

    const role =
      (user.role || '').toLowerCase();

    return (
      role === 'medecin' ||
      role === 'médecin'
    );

  }


  // ==========================================
  // RAFRAÎCHIR UTILISATEUR
  // ==========================================

  refreshUser(): Observable<any> {

    if (!this.isBrowser) {

      return EMPTY;

    }

    return this.getProfile().pipe(

      tap((user: any) => {

        if (user) {

          this.setCurrentUser(
            user
          );

        }

      }),

      catchError(
        this.handleError
      )

    );

  }


  // ==========================================
  // GESTION ERREURS
  // ==========================================

  private handleError(
    error: any
  ): Observable<never> {

    console.error(
      'AuthService Error:',
      error
    );

    return throwError(
      () => error
    );

  }

}