import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { PatientService } from '../services/patient.service';
import { RendezVousService } from '../services/rendez-vous.service';

@Component({
  selector: 'app-secretary-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './secretary-home.html',
  styleUrls: ['./secretary-home.css']
})
export class SecretaryHome implements OnInit {
  rendezVous: any[] = [];
  patients: any[] = [];
  dateDuJour = new Date();
  isLoading = true;

  constructor(
    private rendezVousService: RendezVousService,
    private patientService: PatientService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.chargerTableauDeBord();
    }
  }

  private chargerTableauDeBord(): void {
    const date = this.formatDateApi(this.dateDuJour);

    forkJoin({
      rendezVous: this.rendezVousService.findByDate(date),
      patients: this.patientService.getPatients()
    }).subscribe({
      next: ({ rendezVous, patients }) => {
        this.rendezVous = this.extraireListe(rendezVous).sort(
          (a: any, b: any) => this.heureEnMinutes(a?.heure) - this.heureEnMinutes(b?.heure)
        );
        this.patients = Array.isArray(patients) ? patients : [];
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      }
    });
  }

  private extraireListe(response: any): any[] {
    if (Array.isArray(response)) {
      return response;
    }
    return response?.data || response?.rendezVous || [];
  }

  private formatDateApi(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  private heureEnMinutes(heure: any): number {
    const [heures, minutes] = String(heure || '00:00').split(':').map(Number);
    return (heures || 0) * 60 + (minutes || 0);
  }

  get nouveauxPatients(): any[] {
    return [...this.patients]
      .sort((a: any, b: any) => this.dateCreation(b).getTime() - this.dateCreation(a).getTime())
      .slice(0, 1);
  }

  private dateCreation(patient: any): Date {
    return new Date(patient?.createdAt || patient?.dateCreation || 0);
  }

  get paiementsEnAttente(): number {
    return 0;
  }

  get montantEncaisse(): string {
    return '0 F';
  }

  getNomPatient(rendezVous: any): string {
    const patient = rendezVous?.patient;
    if (patient && typeof patient === 'object') {
      return `${patient?.prenom || ''} ${patient?.nom || ''}`.trim() || 'Patient';
    }
    return rendezVous?.patientNom || 'Patient';
  }

  getNomMedecin(rendezVous: any): string {
    const medecin = rendezVous?.medecin;
    if (medecin && typeof medecin === 'object') {
      return `Dr ${medecin?.prenom || ''} ${medecin?.nom || ''}`.trim();
    }
    return rendezVous?.medecinNom || 'Médecin';
  }

  getStatutLabel(statut: any): string {
    const valeur = String(statut || '').toUpperCase();
    return valeur.includes('CONFIRM') ? 'Confirmé' : valeur.includes('ATTENTE') ? 'En attente' : 'À traiter';
  }

  formatHeure(heure: any): string {
    return String(heure || '--:--');
  }

  formatDateLongue(): string {
    return this.dateDuJour.toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }
}
