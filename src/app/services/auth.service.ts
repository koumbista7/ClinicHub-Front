import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

import { environment } from '../../environnement/environnemnent';
import { TokenService } from './token.service';
import {
  LoginPayload,
  RegisterPayload,
  User
} from '../models/auth.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private apiUrl = `${environment.apiUrl}/auth`;

  private userKey = 'auth_user';

  constructor(
    private http: HttpClient,
    private tokenService: TokenService
  ) {}

  private get storage(): Storage |null {

    return typeof window !== 'undefined' &&
      typeof localStorage !== 'undefined'
      ? localStorage
      : null;

  }

  // ==========================
  // INSCRIPTION
  // ==========================

  register(payload: RegisterPayload): Observable<any> {

    return this.http.post(

      `${this.apiUrl}/register`,

      payload

    );

  }

  // ==========================
  // CONNEXION
  // ==========================

  login(payload: LoginPayload): Observable<any> {

    return this.http.post<any>(

      `${this.apiUrl}/login`,

      payload

    ).pipe(

      tap((res) => {

        this.tokenService.setTokens({

          accessToken: res.accessToken,

          refreshToken: res.refreshToken

        });

        if (this.storage) {

          this.storage.setItem(

            this.userKey,

            JSON.stringify(res.user)

          );

        }

      })

    );

  }

  // ==========================
  // DECONNEXION
  // ==========================

  logout(): Observable<any> {

    const user = this.me();

    return this.http.post(

      `${this.apiUrl}/logout`,

      {

        userId: user?._id

      }

    ).pipe(

      tap(() => {

        this.tokenService.clear();

        if (this.storage) {

          this.storage.removeItem(

            this.userKey

          );

        }

      })

    );

  }

  // ==========================
  // MOT DE PASSE OUBLIE
  // ==========================

  forgotPassword(

    email:string

  ):Observable<any>{

    return this.http.post(

      `${this.apiUrl}/forgot-password`,

      {

        email

      }

    );

  }

  // ==========================
  // RESET PASSWORD
  // ==========================

  resetPassword(

    data:any

  ):Observable<any>{

    return this.http.post(

      `${this.apiUrl}/reset-password`,

      data

    );

  }

  // ==========================
  // UTILISATEUR CONNECTE
  // ==========================

  me(): User | null {

    if (!this.storage) {

      return null;

    }

    const user = this.storage.getItem(

      this.userKey

    );

    return user

      ? JSON.parse(user)

      : null;

  }

}