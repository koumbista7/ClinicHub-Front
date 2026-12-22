import { Component, Inject, OnDestroy, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Subscription } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { PatientHome } from '../patient-home/patient-home';
import { SecretaryHome } from '../secretary-home/secretary-home';
import { AdminHome } from '../admin-home/admin-home';
import { DoctorHome } from '../doctor-home/doctor-home';

@Component({
  selector: 'app-dashboard-home',
  standalone: true,
  imports: [CommonModule, PatientHome, SecretaryHome, AdminHome, DoctorHome],
  template: `
    <app-admin-home *ngIf="role === 'ADMIN' || role === 'RESPONSABLE_CABINET'"></app-admin-home>
    <app-secretary-home *ngIf="role === 'SECRETAIRE'"></app-secretary-home>
    <app-doctor-home *ngIf="role === 'MEDECIN'"></app-doctor-home>
    <app-patient-home *ngIf="role === 'PATIENT'"></app-patient-home>
    <div *ngIf="role !== 'ADMIN' && role !== 'RESPONSABLE_CABINET' && role !== 'SECRETAIRE' && role !== 'MEDECIN' && role !== 'PATIENT'" class="dashboard-home-empty">
      Sélectionnez une rubrique dans le menu.
    </div>
  `
})
export class DashboardHome implements OnInit, OnDestroy {
  role = '';
  private userSubscription: Subscription | null = null;

  constructor(
    private authService: AuthService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.userSubscription = this.authService.currentUser$.subscribe(
        (user: any) => {
          this.role = this.normaliserRole(user?.role || user?.roles);
        }
      );
    }
  }

  ngOnDestroy(): void {
    this.userSubscription?.unsubscribe();
  }

  private normaliserRole(role: any): string {
    const valeur = Array.isArray(role) ? role[0] : role;

    return String(valeur || '')
      .toUpperCase()
      .replace(/^ROLE_/, '')
      .replace(/[\s-]+/g, '_');
  }
}
