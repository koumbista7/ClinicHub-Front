import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PatientService } from '../services/patient.service';
import { MedecinService } from '../services/medecin.service';
import { RendezVousService } from '../services/rendez-vous.service';
import { UserService } from '../services/user.service';

interface AdminDashboardUser {
  _id?: string;
  id?: string;
  nom?: string;
  prenom?: string;
  email?: string;
  role?: string | string[];
  roles?: string[];
  createdAt?: string;
  dateCreation?: string;
}

@Component({
  selector: 'app-admin-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './admin-home.html',
  styleUrls: ['./admin-home.css']
})
export class AdminHome implements OnInit {
  users: AdminDashboardUser[] = [];
  patients: unknown[] = [];
  medecins: unknown[] = [];
  rendezVous: unknown[] = [];

  usersLoading = true;
  patientsLoading = true;
  medecinsLoading = true;
  rendezVousLoading = true;

  usersError = '';
  patientsError = '';
  medecinsError = '';
  rendezVousError = '';

  readonly dateLabel = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date());

  constructor(
    private userService: UserService,
    private patientService: PatientService,
    private medecinService: MedecinService,
    private rendezVousService: RendezVousService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.userService.getUsers().subscribe({
      next: (users) => {
        this.users = users;
        this.usersLoading = false;
      },
      error: () => {
        this.usersError = 'Impossible de charger les utilisateurs.';
        this.usersLoading = false;
      }
    });

    this.patientService.getPatients().subscribe({
      next: (patients) => {
        this.patients = patients;
        this.patientsLoading = false;
      },
      error: () => {
        this.patientsError = 'Impossible de charger les patients.';
        this.patientsLoading = false;
      }
    });

    this.medecinService.getMedecins().subscribe({
      next: (medecins) => {
        this.medecins = medecins;
        this.medecinsLoading = false;
      },
      error: () => {
        this.medecinsError = 'Impossible de charger les médecins.';
        this.medecinsLoading = false;
      }
    });

    this.rendezVousService.getAll().subscribe({
      next: (rendezVous) => {
        this.rendezVous = rendezVous;
        this.rendezVousLoading = false;
      },
      error: () => {
        this.rendezVousError = 'Impossible de charger les rendez-vous.';
        this.rendezVousLoading = false;
      }
    });
  }

  get derniersUtilisateurs(): AdminDashboardUser[] {
    return [...this.users]
      .sort((a, b) => this.dateCreation(b).getTime() - this.dateCreation(a).getTime())
      .slice(0, 4);
  }

  get rendezVousDuMois(): number {
    const maintenant = new Date();
    return this.rendezVous.filter((rendezVous) => {
      const date = this.dateRendezVous(rendezVous);
      return date?.getFullYear() === maintenant.getFullYear()
        && date.getMonth() === maintenant.getMonth();
    }).length;
  }

  nombreParRole(role: string): number {
    return this.users.filter((user) => this.normaliserRole(user.role || user.roles) === role).length;
  }

  roleUtilisateur(user: AdminDashboardUser): string {
    const role = this.normaliserRole(user.role || user.roles);
    const libelles: Record<string, string> = {
      PATIENT: 'Patient',
      MEDECIN: 'Médecin',
      SECRETAIRE: 'Secrétaire',
      ADMIN: 'Administrateur',
      RESPONSABLE_CABINET: 'Responsable'
    };
    return libelles[role] || 'Utilisateur';
  }

  initiales(user: AdminDashboardUser): string {
    return `${user.prenom?.charAt(0) || ''}${user.nom?.charAt(0) || ''}`.toUpperCase() || 'U';
  }

  nomUtilisateur(user: AdminDashboardUser): string {
    return `${user.prenom || ''} ${user.nom || ''}`.trim() || user.email || 'Utilisateur';
  }

  private normaliserRole(role: string | string[] | undefined): string {
    const valeur = Array.isArray(role) ? role[0] : role;
    return String(valeur || '')
      .toUpperCase()
      .replace(/^ROLE_/, '')
      .replace(/[\s-]+/g, '_');
  }

  private dateCreation(user: AdminDashboardUser): Date {
    return this.parseDate(user.createdAt || user.dateCreation) || new Date(0);
  }

  private dateRendezVous(rendezVous: unknown): Date | null {
    if (!rendezVous || typeof rendezVous !== 'object') {
      return null;
    }

    const item = rendezVous as { date?: string; dateRendezVous?: string };
    return this.parseDate(item.dateRendezVous || item.date);
  }

  private parseDate(value: string | undefined): Date | null {
    if (!value) {
      return null;
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
}
