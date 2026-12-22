import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { PatientService } from '../services/patient.service';
import { RendezVousService } from '../services/rendez-vous.service';
import { PrescriptionService } from '../services/prescription.service';
import { ExamenService } from '../services/examen.service';

@Component({
  selector: 'app-patient-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './patient-home.html',
  styleUrls: ['./patient-home.css']
})
export class PatientHome implements OnInit {
  patient: any = null;
  prochainRendezVous: any = null;
  rendezVousAVenir: any[] = [];
  ordonnances: any[] = [];
  examens: any[] = [];
  isLoading = true;

  constructor(
    private authService: AuthService,
    private patientService: PatientService,
    private rendezVousService: RendezVousService,
    private prescriptionService: PrescriptionService,
    private examenService: ExamenService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.chargerDonnees();
    }
  }

  private chargerDonnees(): void {
    const utilisateur = this.authService.getCurrentUser();
    const userId = utilisateur?._id || utilisateur?.id || utilisateur?.authId || '';
    const email = String(utilisateur?.email || '').trim().toLowerCase();

    this.patientService.getPatients().subscribe({
      next: (patients: any[]) => {
        this.patient = patients.find((patient: any) => {
          const ids = [
            patient?._id,
            patient?.id,
            patient?.userId,
            patient?.authId,
            patient?.utilisateurId,
            patient?.user?._id,
            patient?.user?.id
          ];
          const patientEmail = String(
            patient?.email || patient?.user?.email || ''
          ).trim().toLowerCase();

          return ids.some((id: any) => id && String(id) === String(userId)) ||
            (!!email && patientEmail === email);
        });

        const patientId = this.patient?._id || this.patient?.id || '';
        if (!patientId) {
          this.isLoading = false;
          return;
        }

        forkJoin({
          rendezVous: this.rendezVousService.findAVenirByPatient(patientId),
          ordonnances: this.prescriptionService.findByPatient(patientId),
          examens: this.examenService.getDemandes(patientId)
        }).subscribe({
          next: ({ rendezVous, ordonnances, examens }) => {
            this.rendezVousAVenir = this.extraireListe(rendezVous);
            this.rendezVousAVenir.sort((a, b) =>
              this.dateRendezVous(a).getTime() - this.dateRendezVous(b).getTime()
            );
            this.prochainRendezVous = this.rendezVousAVenir[0] || null;
            this.ordonnances = this.extraireListe(ordonnances);
            this.examens = this.extraireListe(examens);
            this.isLoading = false;
          },
          error: () => {
            this.isLoading = false;
          }
        });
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
    return response?.data || response?.rendezVous || response?.ordonnances || response?.examens || [];
  }

  private dateRendezVous(rendezVous: any): Date {
    return new Date(`${rendezVous?.date || ''}T${rendezVous?.heure || '00:00'}`);
  }

  get nomPatient(): string {
    return `${this.patient?.prenom || ''} ${this.patient?.nom || ''}`.trim() || 'Patient';
  }

  get initiales(): string {
    return `${this.patient?.prenom?.charAt(0) || ''}${this.patient?.nom?.charAt(0) || ''}`.toUpperCase() || 'P';
  }

  get nomMedecin(): string {
    const medecin = this.prochainRendezVous?.medecin;
    if (typeof medecin === 'object') {
      return `Dr ${medecin?.prenom || ''} ${medecin?.nom || ''}`.trim();
    }
    return this.prochainRendezVous?.medecinNom || 'Médecin';
  }

  get motifRendezVous(): string {
    return this.prochainRendezVous?.motif || 'Consultation de suivi';
  }

  get allergiesPatient(): string {
    const allergies =
      this.patient?.allergies ||
      this.patient?.allergie ||
      this.patient?.antecedents?.allergies;

    if (Array.isArray(allergies)) {
      const valeurs = allergies
        .map((allergie: any) =>
          typeof allergie === 'string'
            ? allergie
            : allergie?.nom || allergie?.libelle || allergie?.name || ''
        )
        .filter((valeur: string) => valeur.trim());

      return valeurs.join(', ') || 'Aucune connue';
    }

    if (allergies && typeof allergies === 'object') {
      return allergies.nom || allergies.libelle || allergies.name || 'Aucune connue';
    }

    return String(allergies || 'Aucune connue');
  }

  get medecinTraitantPatient(): string {
    const medecin =
      this.patient?.medecinTraitant ||
      this.patient?.medecin ||
      this.patient?.medecinPrincipal ||
      this.patient?.doctor;

    if (medecin && typeof medecin === 'object') {
      const nom = `${medecin?.prenom || medecin?.firstName || ''} ${medecin?.nom || medecin?.lastName || ''}`.trim();
      return nom ? `Dr ${nom}` : medecin?.name || 'Non renseigné';
    }

    return String(
      this.patient?.medecinTraitantNom ||
      this.patient?.medecinNom ||
      medecin ||
      'Non renseigné'
    );
  }

  formatDate(date: any): string {
    if (!date) {
      return 'Date non précisée';
    }
    const valeur = new Date(date);
    return Number.isNaN(valeur.getTime())
      ? String(date)
      : valeur.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  getLibelleDocument(document: any): string {
    const medicament = document?.medicaments?.[0];
    return medicament?.nom || medicament?.medicament || document?.examen || document?.nom || 'Document médical';
  }
}
