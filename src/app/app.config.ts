import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection
} from '@angular/core';

import {
  provideRouter
} from '@angular/router';

import {
  provideHttpClient,
  withFetch,
  withInterceptorsFromDi
} from '@angular/common/http';

import {
  provideAnimations
} from '@angular/platform-browser/animations';

import {
  provideToastr
} from 'ngx-toastr';

import {
  provideClientHydration,
  withEventReplay
} from '@angular/platform-browser';

import {
  routes
} from './app.routes';

import {
  authInterceptorProvider
} from './services/auth.interceptor';


export const appConfig: ApplicationConfig = {

  providers: [

    // Gestion des erreurs globales
    provideBrowserGlobalErrorListeners(),
     provideZoneChangeDetection({ eventCoalescing: true }),
    // Routes Angular
    provideRouter(routes),

    // HTTP + HttpInterceptor classique
    provideHttpClient(
      withFetch(),
      withInterceptorsFromDi()
    ),

    // Authentification JWT
    authInterceptorProvider,

    // Hydratation SSR
    provideClientHydration(
      withEventReplay()
    ),

    // Animations
    provideAnimations(),

    // Notifications
    provideToastr()

  ]

};