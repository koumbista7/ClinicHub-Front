import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';
import { ConsultationService } from '../services/consultation.service';
import { ExamenService } from '../services/examen.service';
import { MedecinService } from '../services/medecin.service';
import { PrescriptionService } from '../services/prescription.service';
import { RendezVousService } from '../services/rendez-vous.service';

interface DoctorDashboardErrors {
  rendezVous?: string;
  consultations?: string;
  examens?: string;
  ordonnances?: string;
}

@Component({
  selector: 'app-doctor-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './doctor-home.html',
  styleUrls: ['./doctor-home.css']
})
export class DoctorHome implements OnInit {
  medecin: any = null;
  rendezVous: any[] = [];
  consultations: any[] = [];
  examens: any[] = [];
  ordonnancesDuJour = 0;
  isLoading = true;
  consultationsLoading = true;
  examensLoading = true;
  errorMessage = '';
  sectionErrors: DoctorDashboardErrors = {};

  readonly dateAujourdhui = this.formaterDateLongue(new Date());
  private readonly dateCle = this.formatDateCle(new Date());

  constructor(
    private authService: AuthService,
    private medecinService: MedecinService,
    private rendezVousService: RendezVousService,
    private consultationService: ConsultationService,
    private examenService: ExamenService,
    private prescriptionService: PrescriptionService,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.chargerMedecin();
  }

  get nomMedecin(): string {
    return `${this.medecin?.prenom || ''} ${this.medecin?.nom || ''}`.trim() || 'Médecin';
  }

  get prochainRendezVous(): any | null {
    const now = new Date();
    return this.rendezVousDuJour.find((rdv) => this.dateHeureRendezVous(rdv) >= now)
      || this.rendezVousDuJour[0]
      || null;
  }

  get rendezVousDuJour(): any[] {
    return this.rendezVous
      .filter((rdv) => this.dateRendezVous(rdv) === this.dateCle && this.normaliser(rdv?.statut) !== 'ANNULE')
      .sort((a, b) => this.heureEnMinutes(a?.heure) - this.heureEnMinutes(b?.heure));
  }

  get consultationsTerminees(): number {
    return this.rendezVousDuJour.filter((rdv) =>
      this.normaliser(rdv?.statut) === 'EFFECTUE'
    ).length;
  }

  get brouillonsACloturer(): any[] {
    return this.consultations.filter((consultation) =>
      this.normaliser(consultation?.statut) === 'BROUILLON'
    );
  }

  get resultatsAExaminer(): any[] {
    return this.examens.filter((examen) =>
      ['TERMINE', 'RESULTAT_RECU', 'RESULTAT_REÇU'].includes(this.normaliser(examen?.statut))
    ).slice(0, 3);
  }

  get examensAExaminerCount(): number {
    return this.examens.filter((examen) =>
      ['TERMINE', 'RESULTAT_RECU', 'RESULTAT_REÇU'].includes(this.normaliser(examen?.statut))
    ).length;
  }

  get totalRendezVousJour(): number {
    return this.rendezVousDuJour.length;
  }

  getNomPatient(source: any): string {
    const patient = source?.patient || source;
    if (typeof patient === 'string') return 'Patient';
    return `${patient?.prenom || ''} ${patient?.nom || ''}`.trim() || 'Patient';
  }

  getInitialesPatient(source: any): string {
    const patient = source?.patient || source;
    return `${patient?.prenom?.charAt(0) || ''}${patient?.nom?.charAt(0) || ''}`.toUpperCase() || 'P';
  }

  getMotif(rdv: any): string {
    return rdv?.motifDetails || rdv?.motif || 'Consultation';
  }

  getLibelleExamen(examen: any): string {
    return examen?.examen || examen?.nom || examen?.libelle || 'Examen';
  }

  getStatutRendezVous(rdv: any): string {
    const status = this.normaliser(rdv?.statut);
    if (status === 'EFFECTUE') return 'Terminée';
    if (status === 'ANNULE') return 'Annulé';
    if (status === 'EN_ATTENTE' || status === 'BROUILLON') return 'En attente';
    if (this.prochainRendezVous === rdv) return 'Prochain';
    return 'Confirmé';
  }

  getClasseStatutRendezVous(rdv: any): string {
    const status = this.getStatutRendezVous(rdv);
    if (status === 'Terminée') return 'completed';
    if (status === 'Prochain') return 'next';
    if (status === 'En attente') return 'pending';
    return 'confirmed';
  }

  ouvrirDossier(rdv: any): void {
    const patientId = this.getId(rdv?.patient) || rdv?.patientId;
    if (!patientId) {
      this.errorMessage = 'Le dossier patient n’est pas accessible pour ce rendez-vous.';
      return;
    }

    this.router.navigate(['/dashboard/patient'], {
      queryParams: { patientId }
    });
  }

  demarrerConsultation(rdv: any): void {
    const patientId = this.getId(rdv?.patient) || rdv?.patientId;
    if (!patientId) {
      this.errorMessage = 'Le patient associé à ce rendez-vous est introuvable.';
      return;
    }

    this.router.navigate(['/dashboard/consultation'], {
      queryParams: {
        patientId,
        patientNom: rdv?.patient?.nom || '',
        patientPrenom: rdv?.patient?.prenom || '',
        medecinId: this.getId(this.medecin),
        rdvId: rdv?._id || rdv?.id || '',
        motif: rdv?.motif || '',
        motifDetails: rdv?.motifDetails || ''
      }
    });
  }

  ouvrirConsultation(consultation: any): void {
    const patientId = this.getId(consultation?.patient);
    this.router.navigate(['/dashboard/consultation'], {
      queryParams: {
        patientId,
        patientNom: consultation?.patient?.nom || '',
        patientPrenom: consultation?.patient?.prenom || '',
        consultationId: consultation?._id || consultation?.id || ''
      }
    });
  }

  ouvrirExamen(examen: any): void {
    this.router.navigate(['/dashboard/examens'], {
      queryParams: {
        examenId: examen?._id || examen?.id || ''
      }
    });
  }

  private chargerMedecin(): void {
    const user = this.authService.getCurrentUser();
    const userId = String(user?._id || user?.id || user?.authId || '');
    const email = String(user?.email || '').trim().toLowerCase();

    this.medecinService.getMedecins().subscribe({
      next: (response: any) => {
        const medecins = Array.isArray(response) ? response : response?.data || response?.medecins || [];
        this.medecin = medecins.find((medecin: any) => {
          const ids = [
            medecin?.userId, medecin?.authId, medecin?.utilisateurId,
            medecin?.user?._id, medecin?.user?.id, medecin?.user?.authId,
            medecin?.authentification?._id, medecin?.authentification?.id
          ];
          const medecinEmail = String(
            medecin?.email || medecin?.user?.email || medecin?.authentification?.email || ''
          ).trim().toLowerCase();
          return ids.some((id: any) => id && String(id) === userId)
            || (!!email && medecinEmail === email);
        });

        const medecinId = this.getId(this.medecin);
        if (!medecinId) {
          this.errorMessage = 'Votre profil médecin est introuvable.';
          this.isLoading = false;
          return;
        }

        this.chargerDonneesMedecin(medecinId);
      },
      error: () => {
        this.errorMessage = 'Impossible de charger votre profil médecin.';
        this.isLoading = false;
      }
    });
  }

  private chargerDonneesMedecin(medecinId: string): void {
    this.rendezVousService.findByMedecin(medecinId).subscribe({
      next: (response: any) => {
        this.rendezVous = this.extraireListe(response);
        this.isLoading = false;
      },
      error: () => {
        this.sectionErrors.rendezVous = 'Impossible de charger l’agenda du jour.';
        this.isLoading = false;
      }
    });

    this.consultationService.findByMedecin(medecinId).subscribe({
      next: (response: any) => {
        this.consultations = this.extraireListe(response);
        this.consultationsLoading = false;
        this.chargerOrdonnancesDuJour();
      },
      error: () => {
        this.sectionErrors.consultations = 'Impossible de charger les consultations.';
        this.consultationsLoading = false;
      }
    });

    this.examenService.getDemandesParMedecin(medecinId).subscribe({
      next: (response: any) => {
        this.examens = this.extraireListe(response);
        this.examensLoading = false;
      },
      error: () => {
        this.sectionErrors.examens = 'Impossible de charger les examens.';
        this.examensLoading = false;
      }
    });
  }

  private chargerOrdonnancesDuJour(): void {
    const consultationsDuJour = this.consultations.filter((consultation) =>
      this.estAujourdhui(consultation?.date || consultation?.createdAt)
    );
    const ids = consultationsDuJour
      .map((consultation) => this.getId(consultation))
      .filter(Boolean);

    if (!ids.length) {
      this.ordonnancesDuJour = 0;
      return;
    }

    forkJoin(ids.map((id) =>
      this.prescriptionService.findByConsultation(id).pipe(
        catchError(() => of(null))
      )
    )).subscribe((responses: any[]) => {
      this.ordonnancesDuJour = responses.reduce((count, response) => {
        if (response === null) return count;
        return count + this.extraireListe(response).length;
      }, 0);
      if (responses.some((response) => response === null)) {
        this.sectionErrors.ordonnances = 'Certaines ordonnances n’ont pas pu être chargées.';
      }
    });
  }

  private extraireListe(response: any): any[] {
    if (Array.isArray(response)) return response;
    const values = response?.data || response?.items || response?.rendezVous
      || response?.consultations || response?.examens || response?.ordonnances;
    return Array.isArray(values) ? values : [];
  }

  private getId(value: any): string {
    if (typeof value === 'string') return value;
    return String(value?._id || value?.id || '');
  }

  private dateRendezVous(rdv: any): string {
    return this.formatDateCle(rdv?.date || rdv?.dateRendezVous || '');
  }

  private dateHeureRendezVous(rdv: any): Date {
    const date = this.dateRendezVous(rdv);
    const time = String(rdv?.heure || '00:00').slice(0, 5);
    return new Date(`${date}T${time}:00`);
  }

  private estAujourdhui(value: any): boolean {
    return this.formatDateCle(value) === this.dateCle;
  }

  private formatDateCle(value: any): string {
    if (!value) return '';
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      return value.slice(0, 10);
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private heureEnMinutes(value: any): number {
    const [hours, minutes] = String(value || '00:00').split(':').map(Number);
    return (hours || 0) * 60 + (minutes || 0);
  }

  private normaliser(value: any): string {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  }

  private formaterDateLongue(date: Date): string {
    return new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(date);
  }
}
