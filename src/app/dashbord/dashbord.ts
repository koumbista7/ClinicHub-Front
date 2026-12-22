import {
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  Inject,
  PLATFORM_ID
} from '@angular/core';

import {
  CommonModule,
  isPlatformBrowser
} from '@angular/common';

import {
  Router,
  RouterOutlet,
  RouterLink,
  RouterLinkActive
} from '@angular/router';

import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';
import { Subscription, interval } from 'rxjs';


interface UtilisateurConnecte {
  prenom?: string;
  nom?: string;
  role?: string;
}


@Component({
  selector: 'app-dashbord',
  standalone: true,

  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive
  ],

  templateUrl: './dashbord.html',
  styleUrls: ['./dashbord.css']
})


export class Dashbord implements OnInit, OnDestroy {

  initiales: string = '';

  sidebarVisible = true;

  notificationsOpen = false;

  utilisateur: UtilisateurConnecte | null = null;
  notificationError = '';

  private isBrowser: boolean;
  private notificationRefresh?: Subscription;


  constructor(
    private authService: AuthService,
    private notificationService: NotificationService,
    private router: Router,
    private cdr: ChangeDetectorRef,

    @Inject(PLATFORM_ID)
    private platformId: Object
  ) {

    this.isBrowser = isPlatformBrowser(this.platformId);

  }

  get notifications$() {
    return this.notificationService.notifications$;
  }

  get unreadCount$() {
    return this.notificationService.unreadCount$;
  }

  ngOnInit(): void {

    /*
     * IMPORTANT :
     * localStorage et les tokens existent uniquement
     * dans le navigateur.
     *
     * Pendant le SSR, on ne fait rien.
     */

    if (!this.isBrowser) {
      return;
    }

    this.chargerUtilisateurConnecte();
    this.calculerInitiales();
    this.refreshNotifications();
    this.notificationRefresh = interval(30_000).subscribe(() => {
      this.refreshNotifications();
    });
  }

  ngOnDestroy(): void {
    this.notificationRefresh?.unsubscribe();
  }


  // ==========================================
  // CALCULER LES INITIALES
  // ==========================================

  calculerInitiales(): void {

    if (!this.isBrowser) {
      return;
    }

    const nom =
      localStorage.getItem('user_nom') || '';

    const prenom =
      localStorage.getItem('user_prenom') || '';

    this.initiales = (
      (prenom.charAt(0) || '') +
      (nom.charAt(0) || '')
    ).toUpperCase();

    this.cdr.detectChanges();

  }


  // ==========================================
  // APRÈS AFFICHAGE
  // ==========================================

  ngAfterViewInit(): void {

    if (!this.isBrowser) {
      return;
    }

    this.cdr.detectChanges();

  }


  // ==========================================
  // SIDEBAR
  // ==========================================

  toggleSidebar(): void {

    this.sidebarVisible =
      !this.sidebarVisible;

  }

  toggleNotifications(): void {
    this.notificationsOpen = !this.notificationsOpen;
    if (this.notificationsOpen) this.refreshNotifications();
  }

  dismissNotification(id: string): void {
    this.notificationService.markRead(id).subscribe({
      error: (error) => {
        console.error('Erreur lors du marquage de la notification comme lue :', error);
        this.notificationError = 'Impossible de mettre à jour cette notification.';
      },
    });
  }

  clearNotifications(): void {
    this.notificationService.markAllRead().subscribe({
      error: (error) => {
        console.error('Erreur lors du marquage des notifications comme lues :', error);
        this.notificationError = 'Impossible de mettre à jour les notifications.';
      },
    });
  }

  private refreshNotifications(): void {
    this.notificationService.loadNotifications().subscribe({
      next: () => this.notificationError = '',
      error: (error) => {
        console.error('Erreur lors du chargement des notifications :', error);
        this.notificationError = 'Les notifications sont momentanément indisponibles.';
      },
    });
  }


  // ==========================================
  // CHARGER UTILISATEUR CONNECTÉ
  // ==========================================

  chargerUtilisateurConnecte(): void {

    if (!this.isBrowser) {
      return;
    }

    this.authService.getProfile().subscribe({

      next: (user: UtilisateurConnecte) => {

        console.log(
          'UTILISATEUR CONNECTÉ :',
          user
        );

        this.utilisateur = user;

        /*
         * Mettre également à jour les initiales
         * à partir de l'utilisateur récupéré.
         */

        const prenom =
          user?.prenom || '';

        const nom =
          user?.nom || '';

        this.initiales = (
          (prenom.charAt(0) || '') +
          (nom.charAt(0) || '')
        ).toUpperCase();

        this.cdr.detectChanges();

      },

      error: (error) => {

        console.error(
          'Erreur récupération utilisateur connecté :',
          error
        );

      }

    });

  }


  // ==========================================
  // NOM UTILISATEUR
  // ==========================================

  get userName(): string {

    if (!this.utilisateur) {
      return '';
    }

    return `
      ${this.utilisateur.prenom || ''}
      ${this.utilisateur.nom || ''}
    `.trim();

  }


  // ==========================================
  // ROLE UTILISATEUR
  // ==========================================

  get userRole(): string {

    const role = Array.isArray(this.utilisateur?.role)
      ? this.utilisateur?.role[0]
      : this.utilisateur?.role;

    return String(role || '')
      .toUpperCase()
      .replace(/^ROLE_/, '')
      .replace(/[\s-]+/g, '_');

  }

  get userRoleLabel(): string {
    return this.userRole.replace(/_/g, ' ');
  }


  // ==========================================
  // INITIALES UTILISATEUR
  // ==========================================

  get userInitials(): string {

    if (this.utilisateur) {

      const prenom =
        this.utilisateur.prenom?.charAt(0) || '';

      const nom =
        this.utilisateur.nom?.charAt(0) || '';

      return (
        `${prenom}${nom}`
      ).toUpperCase();

    }

    return this.initiales;

  }


  // ==========================================
  // LOGOUT
  // ==========================================

  logout(): void {

    if (!this.isBrowser) {
      return;
    }

    /*
     * On utilise AuthService pour nettoyer
     * le token + utilisateur.
     */

    this.authService.logout().subscribe({

      next: () => {

        this.router.navigate(['/login']);

      },

      error: () => {

        /*
         * Même si le serveur refuse le logout,
         * AuthService nettoie normalement la session.
         */

        this.router.navigate(['/login']);

      }

    });

  }

}