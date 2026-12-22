import { Injectable } from '@angular/core';

import {
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
  HTTP_INTERCEPTORS
} from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { Inject, PLATFORM_ID } from '@angular/core';
import {
  Observable,
  BehaviorSubject,
  throwError
} from 'rxjs';

import {
  catchError,
  filter,
  switchMap,
  take
} from 'rxjs/operators';

import { TokenService } from './token.service';
import { Router } from '@angular/router';
import { AlertService } from './alert.service';

@Injectable()
export class AuthInterceptor
  implements HttpInterceptor {

  private isRefreshing = false;

  private refreshSubject =
    new BehaviorSubject<string | null>(null);

  constructor(
  private tokenService: TokenService,
  private router: Router,
  private alertService: AlertService,
  @Inject(PLATFORM_ID) private platformId: Object
) {}

  intercept(
    req: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {

    const access =
      this.tokenService.getAccess();

    let authReq = req;

    if (access) {

      authReq = req.clone({

        setHeaders: {
          Authorization:
            `Bearer ${access}`
        }

      });

    }

    return next.handle(authReq).pipe(

      catchError((err) => {

        /*
         * Ne jamais tenter un refresh
         * si la requête est déjà /refresh
         */
        if (
          err?.status === 401 &&
          !req.url.includes('/auth/refresh') &&
          !req.url.includes('/auth/login')
        ) {

          return this.handle401(
            authReq,
            next
          );

        }

        return throwError(
          () => err
        );

      })

    );
  }

  private handle401(
    req: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {

    if (!this.isRefreshing) {

      this.isRefreshing = true;

      this.refreshSubject.next(null);

      return this.tokenService
        .refresh()

        .pipe(

          switchMap((success) => {

            this.isRefreshing = false;

            if (!success) {

              this.logout();

              return throwError(
                () => new Error(
                  'Session expirée'
                )
              );
            }

            const newAccess =
              this.tokenService.getAccess();

            this.refreshSubject.next(
              newAccess
            );

            const cloned =
              req.clone({

                setHeaders: {

                  Authorization:
                    `Bearer ${newAccess}`

                }

              });

            return next.handle(
              cloned
            );

          }),

          catchError((error) => {

            this.isRefreshing = false;

            this.logout();

            return throwError(
              () => error
            );

          })

        );

    }

    return this.refreshSubject.pipe(

      filter(
        token => token !== null
      ),

      take(1),

      switchMap((token) => {

        const cloned =
          req.clone({

            setHeaders: {

              Authorization:
                `Bearer ${token}`

            }

          });

        return next.handle(
          cloned
        );

      })

    );
  }

  private logout(): void {

  this.tokenService.clear();

  // Ne pas utiliser localStorage pendant le SSR
  if (!isPlatformBrowser(this.platformId)) {
    return;
  }

  localStorage.removeItem('auth_user');

  this.alertService.error(
    'Session expirée, veuillez vous reconnecter'
  );

  this.router.navigate(['/login']);
}
}

export const authInterceptorProvider = {

  provide: HTTP_INTERCEPTORS,

  useClass: AuthInterceptor,

  multi: true

};