// src/app/patient/patient.ts

import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { AlertService } from '../services/alert.service';
import { MedecinService } from '../services/medecin.service';
import { RendezVousService } from '../services/rendez-vous.service';
import { AuthService } from '../services/auth.service';
import { ConsultationService } from '../services/consultation.service';


@Component({
  selector: 'app-patient',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './patient.html',
  styleUrls: ['./patient.css'],
})
export class Patient implements OnInit {

  // =========================================================
  // API
  // =========================================================

  private api = 'http://localhost:3000/api/patient';


  // =========================================================
  // ÉTAT
  // =========================================================

  patients: any[] = [];

  searchTerm = '';
  doctorFilter = '';
  statusFilter = '';
  adminStatusFilter = 'Tous';
  adminWithoutAccountOnly = false;

  currentPage = 1;
  readonly pageSize = 5;

  medecins: any[] = [];

  showForm = false;
  isEditMode = false;
  selectedPatientId: string | null = null;

  // Patient sélectionné pour détail
  selectedPatient: any = null;


  // =========================================================
  // FILTRES RAPIDES (vue médecin)
  // =========================================================

  filtreVusAujourdHui = false;
  filtreAllergies = false;
  filtreResultats = false;


  // =========================================================
  // NOUVEAU PATIENT
  // =========================================================

  newPatient = {
    nom: '',
    prenom: '',
    dateNaissance: '',
    email: '',
    telephone: '',
    sexe: '',
    adresse: '',
    groupeSanguin: '',
    allergies: '',
    antecedents: '',
    contactUrgence: '',
    medecinTraitant: ''
  };


  // =========================================================
  // CONSTRUCTEUR
  // =========================================================

  constructor(
    private http: HttpClient,
    private alertService: AlertService,
    private medecinService: MedecinService,
    private rendezVousService: RendezVousService,
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private consultationService: ConsultationService,
  ) {}


  // =========================================================
  // INITIALISATION
  // =========================================================

  ngOnInit(): void {

    this.loadPatients();
    if (!this.estAdministrateur()) {
      this.loadMedecins();
    }

  }


  // =========================================================
  // RÔLE UTILISATEUR
  // =========================================================

  estMedecin(): boolean {

    const user = this.authService?.getCurrentUser?.();

    if (!user) return false;

    const role = String(user.role || user.roles || '').toUpperCase();

    return role === 'MEDECIN';
  }

  estAdministrateur(): boolean {

    const user = this.authService?.getCurrentUser?.();

    if (!user) return false;

    const role = String(user.role || user.roles || '').toUpperCase();

    return role === 'ADMIN';
  }


  // =========================================================
  // CHARGER MÉDECINS
  // =========================================================

  loadMedecins(): void {

    this.medecinService
      .getMedecins()
      .subscribe({

        next: (response: any) => {
          this.medecins = Array.isArray(response)
            ? response
            : response?.data || response?.medecins || [];
        },

        error: () => {
          this.medecins = [];
        }
      });
  }


  getNomMedecin(medecin: any): string {
    return `${medecin?.prenom || ''} ${medecin?.nom || ''}`.trim() || 'Médecin';
  }


  // =========================================================
  // FILTRES RAPIDES — TOGGLE
  // =========================================================

  toggleFiltreVusAujourdHui(): void {
    this.filtreVusAujourdHui = !this.filtreVusAujourdHui;
    this.resetPage();
  }

  toggleFiltreAllergies(): void {
    this.filtreAllergies = !this.filtreAllergies;
    this.resetPage();
  }

  toggleFiltreResultats(): void {
    this.filtreResultats = !this.filtreResultats;
    this.resetPage();
  }


  // =========================================================
  // GETTER : PATIENTS FILTRÉS
  // =========================================================

  get filteredPatients(): any[] {

    const search = this.searchTerm.trim().toLowerCase();

    if (this.estAdministrateur()) {
      return this.patients.filter((patient) => {
        const searchable = [
          patient?.prenom,
          patient?.nom,
          patient?.telephone,
          patient?.email
        ].filter(Boolean).join(' ').toLowerCase();

        if (search && !searchable.includes(search)) return false;
        if (
          this.adminStatusFilter !== 'Tous' &&
          this.getPatientStatus(patient) !== this.adminStatusFilter
        ) return false;
        if (this.adminWithoutAccountOnly && this.patientHasLoginAccount(patient)) return false;

        return true;
      });
    }

    // ⭐ Vue secrétaire : filtres obligatoires
    if (!this.estMedecin()) {
      if (!this.doctorFilter || !this.statusFilter) {
        return [];
      }
    }

    return this.patients.filter((patient) => {

      // Recherche texte
      const fullName = `${patient?.prenom || ''} ${patient?.nom || ''}`.toLowerCase();
      const searchable = `${fullName} ${patient?.telephone || ''} ${patient?.numeroDossier || ''}`;

      if (search && !searchable.includes(search)) return false;

      // Filtres secrétaire (médecin + statut)
      if (!this.estMedecin()) {

        const doctor = this.getPatientDoctorName(patient).toLowerCase();
        const status = this.getPatientStatus(patient);

        if (this.doctorFilter && doctor !== this.doctorFilter.toLowerCase()) return false;
        if (this.statusFilter && status !== this.statusFilter) return false;
      }

      // Filtres rapides médecin
      if (this.estMedecin()) {

        if (this.filtreVusAujourdHui && !patient?.derniereVisite) return false;

        if (this.filtreAllergies) {
          const allergies = patient?.allergies;
          const aDesAllergies =
            allergies &&
            (Array.isArray(allergies)
              ? allergies.length > 0
              : String(allergies).trim().length > 0);
          if (!aDesAllergies) return false;
        }

        if (this.filtreResultats && !patient?.resultatsEnAttente) return false;
      }

      return true;
    });
  }


  // =========================================================
  // GETTER : PATIENTS PAGINÉS
  // =========================================================

  get paginatedPatients(): any[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredPatients.slice(start, start + this.pageSize);
  }


  // =========================================================
  // GETTER : TOTAL PAGES
  // =========================================================

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredPatients.length / this.pageSize));
  }


  // =========================================================
  // GETTER : FILTRES PRÊTS
  // =========================================================

  get filtersReady(): boolean {
    return Boolean(this.doctorFilter && this.statusFilter);
  }


  // =========================================================
  // STATUT PATIENT
  // =========================================================

  getPatientStatus(patient: any): string {
    const status = String(patient?.statut || patient?.status || 'Actif').toUpperCase();
    return status === 'ARCHIVE' || status === 'ARCHIVED' || status === 'DESACTIVE'
      ? 'Archivé'
      : 'Actif';
  }

  get archivedPatientsCount(): number {
    return this.patients.filter((patient) => this.getPatientStatus(patient) === 'Archivé').length;
  }

  get patientsWithoutAccountCount(): number {
    return this.patients.filter((patient) => !this.patientHasLoginAccount(patient)).length;
  }

  patientHasLoginAccount(patient: any): boolean {
    return Boolean(
      patient?.authId ||
      patient?.userId ||
      patient?.user ||
      patient?.user?._id ||
      patient?.compte ||
      patient?.compte?._id
    );
  }


  // =========================================================
  // INITIALES PATIENT
  // =========================================================

  getPatientInitials(patient: any): string {
    return `${patient?.prenom?.charAt(0) || ''}${patient?.nom?.charAt(0) || ''}`.toUpperCase();
  }


  // =========================================================
  // MÉDECIN PATIENT
  // =========================================================

  getPatientDoctor(patient: any): string {
    const doctor = this.getPatientDoctorName(patient);
    return doctor ? `Dr ${doctor}` : 'Non renseigné';
  }


  private getPatientDoctorName(patient: any): string {
    const doctor = patient?.medecinTraitant || patient?.medecin;
    return this.formaterMedecin(doctor)
      || String(patient?.medecinTraitantNom || patient?.medecinNom || '').trim();
  }


  // =========================================================
  // ⭐ ÂGE PATIENT
  // =========================================================

  getAgePatient(patient: any): number | string {

    const dateNaissance =
      patient?.dateNaissance ||
      patient?.date_naissance ||
      patient?.birthDate;

    if (!dateNaissance) return '—';

    const naissance = new Date(dateNaissance);
    if (isNaN(naissance.getTime())) return '—';

    const aujourdHui = new Date();

    let age = aujourdHui.getFullYear() - naissance.getFullYear();
    const moisDiff = aujourdHui.getMonth() - naissance.getMonth();

    if (moisDiff < 0 ||
        (moisDiff === 0 && aujourdHui.getDate() < naissance.getDate())) {
      age--;
    }

    return age;
  }


  // =========================================================
  // ⭐ ALLERGIES
  // =========================================================

  formaterAllergies(allergies: any): string {

    if (!allergies) return 'Aucune';

    if (Array.isArray(allergies)) {
      return allergies
        .map((a: any) =>
          typeof a === 'string' ? a : (a?.nom || a?.libelle || '')
        )
        .filter(Boolean)
        .join(', ');
    }

    return String(allergies);
  }


  getAllergieClass(patient: any): string {

    const allergies = patient?.allergies;
    if (!allergies) return 'vert';

    const texte = this.formaterAllergies(allergies).toLowerCase();

    if (
      texte.includes('pénicilline') ||
      texte.includes('penicilline') ||
      texte.includes('anaphylactique') ||
      texte.includes('sévère')
    ) {
      return 'rouge';
    }

    return 'jaune';
  }


  // =========================================================
  // PAGINATION
  // =========================================================

  resetPage(): void {
    this.currentPage = 1;
  }

  goToPage(page: number): void {
    this.currentPage = Math.min(Math.max(page, 1), this.totalPages);
  }


  // =========================================================
  // API : CHARGER PATIENT PAR ID
  // =========================================================

  getPatient(id: string) {
    return this.http.get<any>(`${this.api}/${id}`);
  }


  // =========================================================
  // AFFICHER DÉTAIL PATIENT
  // =========================================================

 // =========================================================
// AFFICHER DÉTAIL PATIENT (avec historique + documents)
// =========================================================

voirPatient(id: string): void {

  // 1. Charger le patient
  this.getPatient(id).subscribe({

    next: (patient) => {

      this.selectedPatient = patient;

      // 2. Charger l'historique des consultations
      this.chargerHistoriquePatient(id);

      // 3. Charger les documents (ordonnances, examens...)
      this.chargerDocumentsPatient(id);
    },

    error: () => {
      this.alertService.error(
        "Impossible de charger les détails du patient"
      );
    }
  });
}
// =========================================================
// CHARGER L'HISTORIQUE DES CONSULTATIONS
// =========================================================

private chargerHistoriquePatient(patientId: string): void {

  this.rendezVousService
    .findHistoriqueByPatient(patientId)
    .subscribe({

      next: (response: any) => {

        const rdvs = this.extractAppointments(response);

        const historique = rdvs
          .sort((a: any, b: any) => {
            const dateA = new Date(a.date + 'T' + (a.heure || '00:00')).getTime();
            const dateB = new Date(b.date + 'T' + (b.heure || '00:00')).getTime();
            return dateB - dateA;
          })
          .map((rdv: any) => ({
            date: this.formatDateHistorique(rdv.date),
            medecin: this.getNomMedecinRdv(rdv),
            motif: rdv.motif || rdv.type || 'Consultation',
            diagnostic: rdv.diagnostic || rdv.compteRendu?.diagnostic || '',
            traitement: rdv.traitement || rdv.compteRendu?.traitement || ''
          }));

        if (this.selectedPatient) {
          this.selectedPatient.historique = historique;
        }
      },

      error: () => {
        if (this.selectedPatient) {
          this.selectedPatient.historique = [];
        }
      }
    });
}


// =========================================================
// CHARGER LES DOCUMENTS (ordonnances + examens)
// =========================================================

// =========================================================
// CHARGER LES DOCUMENTS DU PATIENT (depuis les consultations)
// =========================================================

private chargerDocumentsPatient(patientId: string): void {

  console.log('📄 Chargement documents pour patient :', patientId);

  // 1. Charger les consultations du patient
  this.consultationService
    .findByPatient(patientId)
    .subscribe({

      next: (response: any) => {

        const consultations = this.extractData(response);

        console.log('📄 Consultations trouvées :', consultations.length);

        const documents: any[] = [];

        // 2. Pour chaque consultation, extraire ordonnance + examens
        consultations.forEach((consultation: any) => {

          const dateDoc = this.formatDateHistorique(consultation.date);

          // ─── Ordonnance ───
          if (consultation.ordonnance) {

            const medicaments = consultation.ordonnance.medicaments || [];

            documents.push({
              titre: `Ordonnance — ${dateDoc}`,
              date: dateDoc,
              type: 'ordonnance',
              details: medicaments.length > 0
                ? `${medicaments.length} médicament${medicaments.length > 1 ? 's' : ''}`
                : ''
            });
          }

          // ─── Examens ───
          if (Array.isArray(consultation.examens) && consultation.examens.length > 0) {

            documents.push({
              titre: `Analyse de sang — ${dateDoc}`,
              date: dateDoc,
              type: 'examen',
              details: consultation.examens
                .map((e: any) => e.nom || e.libelle || e.examen || '')
                .filter(Boolean)
                .join(', ')
            });
          }
        });

        console.log('📄 Documents extraits :', documents);

        if (this.selectedPatient) {
          this.selectedPatient.documents = documents;
        }
      },

      error: (err) => {
        console.error('❌ Erreur chargement consultations :', err);
        if (this.selectedPatient) {
          this.selectedPatient.documents = [];
        }
      }
    });
}
private extractData(response: any): any[] {

  if (Array.isArray(response)) return response;

  return (
    response?.data ||
    response?.consultations ||
    response?.rendezVous ||
    response?.rendezvous ||
    response?.historique ||
    []
  );
}

// =========================================================
// HELPERS HISTORIQUE
// =========================================================

private formatDateHistorique(dateStr: string): string {

  if (!dateStr) return '';

  const date = new Date(dateStr + 'T00:00:00');
  if (isNaN(date.getTime())) return dateStr;

  const mois = [
    'JANVIER', 'FÉVRIER', 'MARS', 'AVRIL', 'MAI', 'JUIN',
    'JUILLET', 'AOÛT', 'SEPTEMBRE', 'OCTOBRE', 'NOVEMBRE', 'DÉCEMBRE'
  ];

  return `${date.getDate()} ${mois[date.getMonth()]} ${date.getFullYear()}`;
}


private getNomMedecinRdv(rdv: any): string {

  if (!rdv) return 'Médecin';

  const medecin = rdv.medecin;

  if (medecin && typeof medecin === 'object') {
    return `${medecin.prenom || ''} ${medecin.nom || ''}`.trim() || 'Médecin';
  }

  return String(medecin || 'Médecin');
}


  // =========================================================
  // FERMER DÉTAIL
  // =========================================================

  closeDetail(): void {
    this.selectedPatient = null;
  }


  // =========================================================
  // DÉMARRER CONSULTATION DEPUIS LA FICHE PATIENT
  // =========================================================

  demarrerConsultationPatient(patient: any): void {

    if (!patient?._id) return;

    this.router.navigate(['/dashboard/consultation'], {
      queryParams: {
        patientId: patient._id,
        patientNom: patient.nom,
        patientPrenom: patient.prenom
      }
    });
  }


  // =========================================================
  // CHARGER PATIENTS
  // =========================================================

  loadPatients(): void {

    this.http.get<any[]>(this.api).subscribe({

      next: (data) => {
        this.patients = Array.isArray(data) ? data : [];
        const patientId = this.route.snapshot.queryParamMap.get('patientId');
        if (patientId) {
          this.voirPatient(patientId);
        }
        if (!this.estAdministrateur()) {
          this.loadLastVisits();
        }
      },

      error: () => {
        this.alertService.error(
          "Impossible de charger les patients"
        );
      }
    });
  }


  // =========================================================
  // CHARGER DERNIÈRES VISITES
  // =========================================================

  private loadLastVisits(): void {

    this.patients.forEach((patient) => {

      if (!patient?._id) return;

      this.rendezVousService
        .findHistoriqueByPatient(patient._id)
        .subscribe({

          next: (response: any) => {

            const appointments = this.extractAppointments(response);

            const lastVisit = appointments
              .map((appointment: any) => this.getAppointmentDate(appointment))
              .filter((date): date is Date => date !== null)
              .sort((first, second) => second.getTime() - first.getTime())[0];

            if (lastVisit) {
              patient.derniereVisite = this.formatVisitDate(lastVisit);
            }
          },

          error: () => {
            // Silencieux
          }
        });
    });
  }


  private getAppointmentDate(appointment: any): Date | null {

    const rawDate =
      appointment?.date ||
      appointment?.dateRendezVous ||
      appointment?.dateConsultation ||
      appointment?.dateRdv;

    if (!rawDate) return null;

    const date = new Date(rawDate);
    return Number.isNaN(date.getTime()) ? null : date;
  }


  private extractAppointments(response: any): any[] {

    if (Array.isArray(response)) return response;

    return (
      response?.data ||
      response?.rendezVous ||
      response?.rendezvous ||
      response?.historique ||
      []
    );
  }


  private formatVisitDate(date: Date): string {
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(date);
  }


  // =========================================================
  // OUVRIR FORMULAIRE AJOUT
  // =========================================================

  openAddForm(): void {

    this.isEditMode = false;
    this.selectedPatientId = null;

    this.newPatient = {
      nom: '',
      prenom: '',
      dateNaissance: '',
      email: '',
      telephone: '',
      sexe: '',
      adresse: '',
      groupeSanguin: '',
      allergies: '',
      antecedents: '',
      contactUrgence: '',
      medecinTraitant: ''
    };

    this.showForm = true;
  }


  // =========================================================
  // OUVRIR FORMULAIRE MODIFICATION
  // =========================================================

  openEditForm(patient: any): void {

    this.isEditMode = true;
    this.selectedPatientId = patient._id;

    this.newPatient = {
      nom: patient.nom || '',
      prenom: patient.prenom || '',
      dateNaissance: patient.dateNaissance || '',
      email: patient.email || '',
      telephone: patient.telephone || '',
      sexe: patient.sexe || '',
      adresse: patient.adresse || '',
      groupeSanguin: patient.groupeSanguin || patient.groupe_sanguin || '',
      allergies: this.formaterValeur(patient.allergies),
      antecedents: this.formaterValeur(patient.antecedents),
      contactUrgence: patient.contactUrgence || patient.telephoneUrgence || '',
      medecinTraitant: this.formaterMedecin(patient.medecinTraitant || patient.medecin)
    };

    this.showForm = true;
  }


  private formaterValeur(valeur: any): string {

    if (Array.isArray(valeur)) {
      return valeur
        .map((item: any) =>
          typeof item === 'string' ? item : (item?.nom || item?.libelle || '')
        )
        .filter(Boolean)
        .join(', ');
    }

    return String(valeur || '');
  }


  private formaterMedecin(medecin: any): string {

    if (medecin && typeof medecin === 'object') {
      return `${medecin.prenom || ''} ${medecin.nom || ''}`.trim();
    }

    return String(medecin || '');
  }


  // =========================================================
  // AJOUTER / MODIFIER PATIENT
  // =========================================================

  addPatient(): void {

    if (this.isEditMode) {
      this.updatePatient();
      return;
    }

    this.http.post(this.api, this.newPatient).subscribe({

      next: () => {
        this.alertService.success("Patient ajouté avec succès");
        this.loadPatients();
        this.closeForm();
      },

      error: () => {
        this.alertService.error("Erreur lors de l'ajout");
      }
    });
  }


  updatePatient(): void {

    if (!this.selectedPatientId) return;

    this.http.patch(
      `${this.api}/${this.selectedPatientId}`,
      this.newPatient
    ).subscribe({

      next: () => {
        this.alertService.success("Patient modifié avec succès");
        this.loadPatients();
        this.closeForm();
      },

      error: () => {
        this.alertService.error("Erreur modification");
      }
    });
  }


  // =========================================================
  // FERMER FORMULAIRE
  // =========================================================

  closeForm(): void {

    this.showForm = false;
    this.isEditMode = false;
    this.selectedPatientId = null;

    this.newPatient = {
      nom: '',
      prenom: '',
      dateNaissance: '',
      email: '',
      telephone: '',
      sexe: '',
      adresse: '',
      groupeSanguin: '',
      allergies: '',
      antecedents: '',
      contactUrgence: '',
      medecinTraitant: ''
    };
  }

// =========================================================
// HELPERS FICHE PATIENT
// =========================================================

normaliserAllergiesDetail(allergies: any): any[] {

  if (!allergies) return [];

  if (Array.isArray(allergies)) {
    return allergies.map((a: any) => {
      if (typeof a === 'string') {
        return { nom: a, verifiee: false };
      }
      return {
        nom: a?.nom || a?.libelle || '',
        verifiee: a?.verifiee === true || a?.validee === true
      };
    });
  }

  return [{
    nom: String(allergies),
    verifiee: false
  }];
}


normaliserAntecedentsDetail(antecedents: any): string[] {

  if (!antecedents) return [];

  if (Array.isArray(antecedents)) {
    return antecedents
      .map((a: any) =>
        typeof a === 'string' ? a : (a?.nom || a?.libelle || '')
      )
      .filter(Boolean);
  }

  return [String(antecedents)];
}
  // =========================================================
  // SUPPRIMER PATIENT
  // =========================================================

  deletePatient(id: string): void {

    if (!confirm("Voulez-vous supprimer ce patient ?")) return;

    this.http.delete(`${this.api}/${id}`).subscribe({

      next: () => {
        this.alertService.success("Patient supprimé avec succès");
        this.loadPatients();
      },

      error: () => {
        this.alertService.error("Erreur suppression");
      }
    });
  }
}