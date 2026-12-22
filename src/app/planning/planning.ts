// src/app/planning/planning.ts

import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  Inject,
  PLATFORM_ID
} from '@angular/core';

import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';

import {
  asyncScheduler,
  Subscription,
  forkJoin,
  observeOn,
  of
} from 'rxjs';

import { catchError } from 'rxjs/operators';

import { RendezVousService } from '../services/rendez-vous.service';
import { MedecinService } from '../services/medecin.service';
import { PatientService } from '../services/patient.service';
import { AuthService } from '../services/auth.service';
import { JoursFeriesService } from '../services/jour-feries.service';
import { TypeMedecin } from '../models/typeMedcin.enums';
import { Role } from '../models/role.enums';
import { Router } from '@angular/router';
import { ConsultationService } from '../services/consultation.service';
import { PrescriptionService } from '../services/prescription.service';
import { ExamenService } from '../services/examen.service';
import { StatutRendezVous } from '../models/statusRendezvous.enum';
import { BlocageService } from '../services/blocage.service';

// ✅ IMPORT DE L'ENUM MOTIF
import { MotifConsultation } from '../models/motif-consultation.enum';


@Component({
  selector: 'app-planning',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './planning.html',
  styleUrls: ['./planning.css']
})
export class Planning implements OnInit, OnDestroy {

  // =========================================================
  // INJECTION SERVICES
  // =========================================================

  private rendezVousService = inject(RendezVousService);
  private http = inject(HttpClient);
  private medecinService = inject(MedecinService);
  private patientService = inject(PatientService);
  private authService = inject(AuthService);
  private joursFeriesService = inject(JoursFeriesService);
  private consultationService = inject(ConsultationService);
  private examenService = inject(ExamenService);
  private prescriptionService = inject(PrescriptionService);
  private blocageService = inject(BlocageService);

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private router: Router
  ) {}

  // =========================================================
  // MODE
  // =========================================================

  mode: 'medecin' | 'patient' | 'secretaire' = 'medecin';

  ongletActif: 'avenir' | 'historique' = 'avenir';


  // =========================================================
  // SEMAINE
  // =========================================================

  semaine: {
    nom: string;
    date: string;
  }[] = [];


  // =========================================================
  // DATE
  // =========================================================

  dateSelectionnee: string = '';


  // =========================================================
  // RENDEZ-VOUS
  // =========================================================

  rendezVous: any[] = [];
  rendezVousAVenir: any[] = [];
  rendezVousHistorique: any[] = [];


  // =========================================================
  // DISPONIBILITÉS
  // =========================================================

  dureeCreneau: number = 20;
  horairesCabinetCharges = false;
  erreurChargementHorairesCabinet = false;
  dureeCreneauFormulaire = 20;


  // =========================================================
  // CRÉNEAUX
  // =========================================================

  creneauxCabinetFormulaire: string[] = [];
  groupesCreneauxCabinetFormulaire: { label: string; creneaux: string[] }[] = [];


  // =========================================================
  // FORMULAIRE RDV
  // =========================================================

  showRdvForm: boolean = false;
  rendezVousEnReportPatient: any = null;
  specialite: string = '';
  medecinId: string = '';

  // ✅ MOTIF : enum
  motif: MotifConsultation | '' = '';

  // ✅ MOTIF DÉTAILS : texte libre
  motifDetails: string = '';

  heureSelectionnee: string = '';
  patientSelectionneId: string = '';


  // =========================================================
  // UTILISATEUR CONNECTÉ
  // =========================================================

  userId: string = '';
  userNom: string = '';
  userPrenom: string = '';
  userEmail: string = '';
  userNomComplet: string = '';
  userRole: string = '';
  isConnected: boolean = false;


  // =========================================================
  // MÉDECIN / PATIENT CONNECTÉ
  // =========================================================

  medecinConnecteId: string = '';
  medecinConnecte: any = null;

  patientConnecteId: string = '';
  patientConnecte: any = null;


  // =========================================================
  // PATIENTS
  // =========================================================

  patients: any[] = [];
  patientsCache: Map<string, any> = new Map();


  // =========================================================
  // MÉDECINS
  // =========================================================

  medecins: any[] = [];
  private tousLesMedecins: any[] = [];

  consultationEnModification: any = null;
  showModifierConsultationModal = false;

  nouvelExamen = '';
  nouveauMedicament = '';
  nouvellePosologie = '';
  nouvelleDuree = '';
  nouvelleQuantite = '';


  // =========================================================
  // SPÉCIALITÉS
  // =========================================================

  specialites: string[] = Object.values(TypeMedecin);


  // =========================================================
  // ✅ MOTIFS DE CONSULTATION (ENUM)
  // =========================================================

  motifs: string[] = Object.values(MotifConsultation);


  // =========================================================
  // SUBSCRIPTION
  // =========================================================

  private authSubscription: Subscription | null = null;


  // =========================================================
  // ⏰ HEURE ACTUELLE (mise à jour toutes les 30 secondes)
  // =========================================================

  heureActuelleMinutes: number = 0;
  private timerHeureActuelle: any = null;


  // =========================================================
  // CONSULTATIONS CLÔTURÉES
  // =========================================================

  consultationsCloturees: any[] = [];
  consultationSelectionnee: any = null;
  showConsultationDetailsModal = false;
  isSavingConsultation = false;

  dureesPossibles: number[] = [15, 20, 30, 45];

  joursFeries: { date: string; nom: string; }[] = [];
  showJoursFeries: boolean = true;

  // =========================================================
  // VUE MÉDECIN
  // =========================================================

  vuePeriode: 'jour' | 'semaine' | 'mois' = 'semaine';
  readonly heuresAgenda: number[] = Array.from({ length: 11 }, (_, index) => index + 8);

  // Vue JOUR
  creneauxJourMedecin: {
    heure: string;
    heureFin: string;
    rdv: any | null;
    statut: 'termine' | 'a_venir' | 'libre' | 'bloque';
    estActif: boolean;
    estPauseDejeuner: boolean;
    motifBlocage?: string | null;
    blocageId?: string | null;
  }[] = [];

  // Vue SEMAINE
  semaineMedecin: {
    date: string;
    nomJour: string;
    estAujourdHui: boolean;
    rdv: any[];
  }[] = [];

  // Vue MOIS
  moisMedecin: {
    date: string;
    jour: number;
    estMoisActuel: boolean;
    estAujourdHui: boolean;
    nbRdv: number;
    rdv: any[];
  }[] = [];

  nomMoisActuel: string = '';

  get aDesRendezVousDansLaJournee(): boolean {
    return this.creneauxJourMedecin.some((creneau) => !!creneau.rdv);
  }

  get joursAffichesMedecin(): typeof this.semaineMedecin {
    if (this.vuePeriode === 'jour') {
      return this.semaineMedecin.filter((jour) => jour.date === this.dateSelectionnee);
    }

    return this.semaineMedecin;
  }

  get colonnesAgendaMedecin(): string {
    return `52px repeat(${Math.max(1, this.joursAffichesMedecin.length)}, minmax(88px, 1fr))`;
  }


  // =========================================================
  // BLOCAGE DE CRÉNEAUX
  // =========================================================

  showBlocageForm = false;

  blocageForm = {
    date: '',
    heureDebut: '12:30',
    heureFin: '14:30',
    motif: 'Pause déjeuner'
  };

  blocagesJourMedecin: any[] = [];


  // =========================================================
  // VUE SECRÉTAIRE
  // =========================================================

  medecinFiltreId: string = '';
  medecinFiltre: any = null;
  rendezVousSemaineSecretaire: any[] = [];
  horairesCabinetSecretaire: any = null;
  rendezVousSelectionneSecretaire: any = null;
  dateReportSecretaire = '';
  heureReportSecretaire = '';
  afficherFormulaireReportSecretaire = false;

  creneauxJourSecretaire: {
    heure: string;
    rdv: any | null;
    statut: 'termine' | 'a_venir' | 'en_attente' | 'bloque' | 'libre';
    estPauseDejeuner?: boolean;
  }[] = [];

  resumeJour = {
    total: 0,
    confirmes: 0,
    enAttente: 0,
    termines: 0,
    annules: 0
  };

  alerteRdvAConfirmer: any[] = [];
  isLoadingJourSecretaire: boolean = false;


  // =========================================================
  // INITIALISATION
  // =========================================================

  ngOnInit(): void {

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const aujourdHui = new Date();
    this.dateSelectionnee = this.formatDate(aujourdHui);
    this.chargerHorairesCabinet();

    // ⏰ Initialiser l'heure actuelle
    this.mettreAJourHeureActuelle();

    // ⏰ Rafraîchir l'heure toutes les 30 secondes
    this.timerHeureActuelle = setInterval(() => {
      this.mettreAJourHeureActuelle();
    }, 30000);

    this.genererSemaine();

    this.recupererUtilisateurConnecte();

    this.chargerTousLesPatients();
    this.chargerMedecins();

    this.authSubscription =
      this.authService.currentUser$
      .pipe(observeOn(asyncScheduler))
      .subscribe({
        next: () => {
          this.recupererUtilisateurConnecte();
          this.determinerModeEtChargerDonnees();
        },
        error: (error: any) => {
          console.error('ERREUR UTILISATEUR COURANT :', error);
        }
      });

    setTimeout(() => {
      this.determinerModeEtChargerDonnees();
    }, 500);
  }


  // =========================================================
  // DESTRUCTION
  // =========================================================

  ngOnDestroy(): void {
    if (this.authSubscription) {
      this.authSubscription.unsubscribe();
    }

    // ⏰ Nettoyer le timer
    if (this.timerHeureActuelle) {
      clearInterval(this.timerHeureActuelle);
      this.timerHeureActuelle = null;
    }
  }

  private chargerHorairesCabinet(): void {
    this.http.get<any>('http://localhost:3000/api/horaires-cabinet')
      .subscribe({
        next: (response: any) => {
          const horaires = response?.data || response;
          this.horairesCabinetSecretaire = horaires;
          this.horairesCabinetCharges = !!horaires;
          this.erreurChargementHorairesCabinet = !horaires;

          if (this.medecinId && this.dateSelectionnee) {
            this.chargerCreneauxCabinet();
          }
          this.reconstruireVueMedecin();
        },
        error: (error: HttpErrorResponse) => {
          console.error('❌ ERREUR CHARGEMENT HORAIRES CABINET :', error);
          this.horairesCabinetCharges = true;
          this.erreurChargementHorairesCabinet = true;
          this.creneauxCabinetFormulaire = [];
          this.groupesCreneauxCabinetFormulaire = [];
          if (this.medecinId && this.dateSelectionnee) {
            this.chargerCreneauxCabinet();
          }
        }
      });
  }


  // =========================================================
  // ⏰ METTRE À JOUR L'HEURE ACTUELLE
  // =========================================================

  private mettreAJourHeureActuelle(): void {
    const maintenant = new Date();
    this.heureActuelleMinutes =
      maintenant.getHours() * 60 + maintenant.getMinutes();

    // Rafraîchir la vue jour du médecin pour recalculer les créneaux actifs
    if (this.mode === 'medecin' && this.vuePeriode === 'jour') {
      this.reconstruireVueMedecin();
    }
  }


  // =========================================================
  // ⏰ VÉRIFIER SI LE RDV PEUT ÊTRE DÉMARRÉ
  // =========================================================

  peutDemarrerConsultation(creneau: any): boolean {

    if (!creneau || !creneau.rdv) return false;

    const statut = this.normaliserTexte(creneau.rdv.statut);

    // Seuls les RDV confirmés peuvent être démarrés
    if (statut !== 'confirme') return false;

    // Doit être aujourd'hui
    const dateAujourdHui = this.formatDate(new Date());
    if (this.dateSelectionnee !== dateAujourdHui) return false;

    // ⏰ L'heure actuelle doit être >= heure du RDV
    const heureRdvMinutes = this.stringToMinutes(creneau.heure);

    return this.heureActuelleMinutes >= heureRdvMinutes;
  }


  estRdvEnRetard(creneau: any): boolean {

    if (!this.peutDemarrerConsultation(creneau)) return false;

    const heureRdvMinutes = this.stringToMinutes(creneau.heure);
    const retard = this.heureActuelleMinutes - heureRdvMinutes;

    // En retard si plus de 15 minutes après l'heure prévue
    return retard >= 15;
  }


  // =========================================================
  // ⏰ VÉRIFIER SI LE RDV EST EN ATTENTE
  // =========================================================

  isRdvEnAttente(rdv: any): boolean {
    if (!rdv) return false;
    const s = this.normaliserTexte(rdv.statut);
    return s === 'en_attente' || s === 'nouveau' || s === 'brouillon';
  }


  // =========================================================
  // DÉTERMINER MODE
  // =========================================================

  determinerModeEtChargerDonnees(): void {

    if (this.estPatient() && this.patientConnecteId) {
      this.mode = 'patient';
      this.chargerDonneesPatient();
      return;
    }

    if (this.estMedecin() && this.medecinConnecteId) {
      this.mode = 'medecin';
      this.chargerDonneesMedecin();
      return;
    }

    if (this.estSecretaire()) {
      this.mode = 'secretaire';
      this.chargerDonneesSecretaire();
      return;
    }

    this.mode = 'medecin';
    this.chargerRendezVous();

    console.log('MODE D’AFFICHAGE :', this.mode);
  }


  // =========================================================
  // ONGLET PATIENT
  // =========================================================

  changerOnglet(onglet: 'avenir' | 'historique'): void {
    this.ongletActif = onglet;
  }


  // =========================================================
  // ✅ HELPERS MOTIF
  // =========================================================

  getMotifLabel(rdv: any): string {
    if (!rdv) return 'Consultation';

    const motif = rdv.motif;

    if (
      motif &&
      Object.values(MotifConsultation).includes(motif as MotifConsultation)
    ) {
      return motif;
    }

    if (rdv.type) return String(rdv.type);

    return 'Consultation';
  }

  getMotifDetails(rdv: any): string {
    if (!rdv) return '';
    return rdv.motifDetails || '';
  }

  aDesDetailsMotif(rdv: any): boolean {
    const details = this.getMotifDetails(rdv);
    return !!(details && details.trim().length > 0);
  }


  // =========================================================
  // ⭐ RECONSTRUIRE LA VUE ACTIVE
  // =========================================================

  private reconstruireVueMedecin(): void {

    if (this.vuePeriode === 'jour') {
      this.construireCreneauxJourMedecin();
    } else if (this.vuePeriode === 'semaine') {
      this.construireVueSemaine();
    } else if (this.vuePeriode === 'mois') {
      this.construireVueMois();
    }

    if (this.vuePeriode !== 'mois') {
      this.construireVueMois();
    }
  }


  // =========================================================
  // ⭐ VUE PÉRIODE MÉDECIN
  // =========================================================

  changerVuePeriode(periode: 'jour' | 'semaine' | 'mois'): void {

    console.log('🔄 Changement de vue :', periode);

    this.vuePeriode = periode;

    if (this.mode === 'secretaire') {
      this.chargerRendezVousTousMedecins();
      return;
    }

    if (periode === 'jour') {
      this.chargerBlocagesJour().then(() => {
        this.reconstruireVueMedecin();
      });
      return;
    }

    this.chargerRdvEtendus().then(() => {
      console.log('📊 Reconstruction de la vue :', periode);
      this.reconstruireVueMedecin();
    });
  }


  // =========================================================
  // ⭐ CHARGER LES RDV ÉTENDUS (semaine / mois)
  // =========================================================

  private chargerRdvEtendus(): Promise<void> {

    return new Promise((resolve) => {

      if (!this.medecinConnecteId) {
        console.warn('⚠️ Pas de médecin connecté, on garde les RDV existants');
        resolve();
        return;
      }

      this.rendezVousService
        .findByMedecin(this.medecinConnecteId)
        .subscribe({
          next: (response: any) => {

            const data = this.extractData(response);

            const rdvNormalises = data.map((rdv: any) => ({
              ...rdv,
              date: this.normaliserDate(rdv?.date),
              heure: this.normaliserHeure(rdv?.heure)
            }));

            this.rendezVous = rdvNormalises.filter((rdv: any) => {
              const statut = this.normaliserTexte(rdv?.statut);
              return statut !== 'annule';
            });

            this.mettreAJourPatientsRdv();

            console.log('✅ RDV ÉTENDUS CHARGÉS :', this.rendezVous.length);

            resolve();
          },
          error: (error: HttpErrorResponse) => {
            console.error('❌ ERREUR CHARGEMENT RDV ÉTENDUS :', error);
            resolve();
          }
        });
    });
  }


  // =========================================================
  // ⭐ VUE SEMAINE MÉDECIN
  // =========================================================

  private construireVueSemaine(source: any[] = this.rendezVous): void {

    this.semaineMedecin = [];

    if (!this.dateSelectionnee) {
      return;
    }

    const dateRef = new Date(this.dateSelectionnee + 'T00:00:00');
    const jourSemaine = dateRef.getDay();
    const decalage = jourSemaine === 0 ? -6 : 1 - jourSemaine;

    const lundi = new Date(dateRef);
    lundi.setDate(dateRef.getDate() + decalage);

    const nomsJours = [
      'Lundi', 'Mardi', 'Mercredi', 'Jeudi',
      'Vendredi', 'Samedi', 'Dimanche'
    ];

    const aujourdHuiStr = this.formatDate(new Date());

    for (let i = 0; i < 7; i++) {

      const jour = new Date(lundi);
      jour.setDate(lundi.getDate() + i);

      const dateStr = this.formatDate(jour);

      const rdvDuJour = source
        .filter((r: any) => {
          const dateRdv = this.getDateRendezVous(r);
          return dateRdv === dateStr;
        })
        .sort((a: any, b: any) =>
          this.stringToMinutes(a.heure) -
          this.stringToMinutes(b.heure)
        );

      this.semaineMedecin.push({
        date: dateStr,
        nomJour: nomsJours[i],
        estAujourdHui: dateStr === aujourdHuiStr,
        rdv: rdvDuJour
      });
    }
  }


  // =========================================================
  // ⭐ VUE MOIS MÉDECIN
  // =========================================================

  private construireVueMois(source: any[] = this.rendezVous): void {

    this.moisMedecin = [];

    if (!this.dateSelectionnee) {
      return;
    }

    const dateRef = new Date(this.dateSelectionnee + 'T00:00:00');
    const annee = dateRef.getFullYear();
    const mois = dateRef.getMonth();

    const nomsMois = [
      'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
      'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
    ];

    this.nomMoisActuel = `${nomsMois[mois]} ${annee}`;

    const premierJour = new Date(annee, mois, 1);
    const dernierJour = new Date(annee, mois + 1, 0);

    const aujourdHuiStr = this.formatDate(new Date());

    const jourSemainePremier = premierJour.getDay();
    const decalage = jourSemainePremier === 0 ? 6 : jourSemainePremier - 1;

    for (let i = 0; i < decalage; i++) {
      this.moisMedecin.push({
        date: '',
        jour: 0,
        estMoisActuel: false,
        estAujourdHui: false,
        nbRdv: 0,
        rdv: []
      });
    }

    for (let j = 1; j <= dernierJour.getDate(); j++) {

      const jour = new Date(annee, mois, j);
      const dateStr = this.formatDate(jour);

      const rdvDuJour = source
        .filter((r: any) => {
          const dateRdv = this.getDateRendezVous(r);
          return dateRdv === dateStr;
        })
        .sort((a: any, b: any) =>
          this.stringToMinutes(a.heure) -
          this.stringToMinutes(b.heure)
        );

      this.moisMedecin.push({
        date: dateStr,
        jour: j,
        estMoisActuel: true,
        estAujourdHui: dateStr === aujourdHuiStr,
        nbRdv: rdvDuJour.length,
        rdv: rdvDuJour
      });
    }
  }


  // =========================================================
  // ⭐ NAVIGATION MOIS PRÉCÉDENT / SUIVANT
  // =========================================================

  changerMoisPrecedent(): void {

    const date = new Date(this.dateSelectionnee + 'T00:00:00');
    if (isNaN(date.getTime())) return;

    date.setMonth(date.getMonth() - 1);
    this.dateSelectionnee = this.formatDate(date);

    this.genererSemaine();

    if (this.mode === 'secretaire') {
      this.chargerRendezVousTousMedecins();
      return;
    }

    this.chargerRdvEtendus().then(() => {
      this.reconstruireVueMedecin();
    });
  }


  changerMoisSuivant(): void {

    const date = new Date(this.dateSelectionnee + 'T00:00:00');
    if (isNaN(date.getTime())) return;

    date.setMonth(date.getMonth() + 1);
    this.dateSelectionnee = this.formatDate(date);

    this.genererSemaine();

    if (this.mode === 'secretaire') {
      this.chargerRendezVousTousMedecins();
      return;
    }

    this.chargerRdvEtendus().then(() => {
      this.reconstruireVueMedecin();
    });
  }

  allerAujourdhui(): void {
    this.dateSelectionnee = this.formatDate(new Date());
    this.genererSemaine();
    this.changerDate();
  }


  // =========================================================
  // ⭐ SÉLECTIONNER UN JOUR DEPUIS VUE SEMAINE / MOIS
  // =========================================================

  selectionnerJourDepuisVue(dateStr: string): void {

    if (!dateStr) return;

    this.dateSelectionnee = dateStr;
    this.vuePeriode = 'jour';

    this.genererSemaine();

    if (this.medecinConnecteId) {
      this.chargerBlocagesJour().then(() => {
        this.chargerDonneesMedecin();
      });
    } else {
      this.construireCreneauxJourMedecin();
    }
  }

  selectionnerDateSemaine(dateStr: string): void {
    if (!dateStr) return;

    this.dateSelectionnee = dateStr;
    this.changerDate();
  }


  // =========================================================
  // HELPERS STATUT (vues semaine / mois)
  // =========================================================

  getStatutClassVue(statut: string): string {
    const s = this.normaliserTexte(statut);
    if (s === 'effectue') return 'termine';
    if (s === 'confirme') return 'a-venir';
    if (s === 'en_attente' || s === 'nouveau' || s === 'brouillon') return 'a-venir';
    if (s === 'annule') return 'termine';
    return 'a-venir';
  }

  getStatutLabelVue(statut: string): string {
    const s = this.normaliserTexte(statut);
    if (s === 'effectue') return 'Terminée';
    if (s === 'confirme') return 'Confirmé';
    if (s === 'en_attente' || s === 'nouveau' || s === 'brouillon') return 'En attente';
    if (s === 'annule') return 'Annulé';
    return statut;
  }


  // =========================================================
  // BLOCAGE DE CRÉNEAUX
  // =========================================================

  ouvrirBlocageForm(): void {

    this.blocageForm = {
      date: this.dateSelectionnee,
      heureDebut: '12:30',
      heureFin: '14:30',
      motif: 'Pause déjeuner'
    };

    this.showBlocageForm = true;
  }


  fermerBlocageForm(): void {
    this.showBlocageForm = false;
  }


  confirmerBlocage(): void {

    if (!this.medecinConnecteId) {
      alert('Aucun médecin connecté.');
      return;
    }

    const { date, heureDebut, heureFin, motif } = this.blocageForm;

    if (!date || !heureDebut || !heureFin) {
      alert('Veuillez remplir la date et les heures.');
      return;
    }

    if (this.stringToMinutes(heureDebut) >= this.stringToMinutes(heureFin)) {
      alert('L\'heure de fin doit être après l\'heure de début.');
      return;
    }

    this.blocageService.create({
      medecin: this.medecinConnecteId,
      date,
      heureDebut,
      heureFin,
      motif
    }).subscribe({
      next: () => {
        this.showBlocageForm = false;
        alert('Créneau bloqué avec succès.');

        this.chargerBlocagesJour().then(() => {
          this.reconstruireVueMedecin();
        });
      },
      error: (err) => {
        console.error('❌ ERREUR BLOCAGE :', err);
        alert('Erreur lors du blocage.');
      }
    });
  }


  chargerBlocagesJour(): Promise<void> {

    return new Promise((resolve) => {

      if (!this.medecinConnecteId || !this.dateSelectionnee) {
        this.blocagesJourMedecin = [];
        resolve();
        return;
      }

      this.blocageService
        .findByMedecinAndDate(this.medecinConnecteId, this.dateSelectionnee)
        .subscribe({
          next: (blocages: any[]) => {
            this.blocagesJourMedecin = blocages || [];
            console.log('🔒 BLOCAGES CHARGÉS :', this.blocagesJourMedecin);
            resolve();
          },
          error: (err) => {
            console.error('❌ ERREUR CHARGEMENT BLOCAGES :', err);
            this.blocagesJourMedecin = [];
            resolve();
          }
        });
    });
  }


  supprimerBlocage(id: string): void {

    if (!id) return;
    if (!confirm('Voulez-vous supprimer ce blocage ?')) return;

    this.blocageService.delete(id).subscribe({
      next: () => {
        this.chargerBlocagesJour().then(() => {
          this.reconstruireVueMedecin();
        });
      },
      error: (err) => {
        console.error('❌ ERREUR SUPPRESSION BLOCAGE :', err);
        alert('Erreur lors de la suppression.');
      }
    });
  }


  estCreneauBloque(heure: string): any | null {

    const minutes = this.stringToMinutes(heure);

    return this.blocagesJourMedecin.find((b: any) => {
      const debut = this.stringToMinutes(b.heureDebut);
      const fin = this.stringToMinutes(b.heureFin);
      return minutes >= debut && minutes < fin;
    }) || null;
  }


  // =========================================================
  // FORMAT DATE
  // =========================================================

  private formatDate(date: Date): string {
    return (
      date.getFullYear() +
      '-' +
      String(date.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(date.getDate()).padStart(2, '0')
    );
  }


  // =========================================================
  // FORMAT DATE AFFICHAGE
  // =========================================================

  formatDateAffichage(dateStr: string): string {

    const date = new Date(dateStr + 'T00:00:00');

    if (isNaN(date.getTime())) {
      return dateStr;
    }

    const formatted = date.toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }

  get periodeSemaineAffichage(): string {
    if (this.semaineMedecin.length === 0) {
      return this.formatDateAffichage(this.dateSelectionnee);
    }

    const debut = new Date(this.semaineMedecin[0].date + 'T00:00:00');
    const fin = new Date(this.semaineMedecin[this.semaineMedecin.length - 1].date + 'T00:00:00');
    const memeMois = debut.getMonth() === fin.getMonth();
    const optionsDebut: Intl.DateTimeFormatOptions = {
      day: 'numeric',
      ...(memeMois ? {} : { month: 'long' })
    };
    const libelleDebut = debut.toLocaleDateString('fr-FR', optionsDebut);
    const libelleFin = fin.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    return `${libelleDebut} – ${libelleFin}`;
  }

  getPositionRendezVous(rdv: any): { [key: string]: string } {
    const debutJour = 8 * 60;
    const debutRdv = this.stringToMinutes(this.normaliserHeure(rdv?.heure));
    const duree = Number(rdv?.duree || rdv?.dureeMinutes || this.dureeCreneau || 30);
    const top = Math.max(0, debutRdv - debutJour);
    const hauteur = Math.max(26, Math.min(duree, 600 - top));

    return {
      top: `${top}px`,
      height: `${hauteur}px`
    };
  }

  getCouleurRendezVous(rdv: any): string {
    const statut = this.normaliserTexte(rdv?.statut);

    if (statut === 'en_attente' || statut === 'nouveau' || statut === 'brouillon') {
      return 'en-attente';
    }
    if (statut === 'effectue') {
      return 'termine';
    }
    if (statut === 'annule') {
      return 'annule';
    }

    return 'confirme';
  }


  // =========================================================
  // FORMAT DATE PATIENT
  // =========================================================

  formatDatePatient(dateStr: string, format: string): string {

    if (!dateStr) return '';

    const date = new Date(dateStr + 'T00:00:00');

    if (isNaN(date.getTime())) return dateStr;

    const jours = [
      'DIMANCHE', 'LUNDI', 'MARDI', 'MERCREDI',
      'JEUDI', 'VENDREDI', 'SAMEDI'
    ];

    const mois = [
      'JANVIER', 'FÉVRIER', 'MARS', 'AVRIL', 'MAI', 'JUIN',
      'JUILLET', 'AOÛT', 'SEPTEMBRE', 'OCTOBRE', 'NOVEMBRE', 'DÉCEMBRE'
    ];

    const jour = date.getDate();
    const moisIndex = date.getMonth();
    const annee = date.getFullYear();
    const jourSemaine = date.getDay();

    if (format === 'EEEE') return jours[jourSemaine];

    if (format === 'dd MMMM') {
      return String(jour).padStart(2, '0') + ' ' + mois[moisIndex];
    }

    if (format === 'd MMMM yyyy') {
      return jour + ' ' + mois[moisIndex] + ' ' + annee;
    }

    return dateStr;
  }


  // =========================================================
  // GÉNÉRER SEMAINE
  // =========================================================

  genererSemaine(): void {

    this.semaine = [];

    if (!this.dateSelectionnee) return;

    const debut = new Date(this.dateSelectionnee + 'T00:00:00');

    if (isNaN(debut.getTime())) return;

    for (let i = 0; i < 7; i++) {

      const date = new Date(debut);
      date.setDate(debut.getDate() + i);

      const nom = date.toLocaleDateString('fr-FR', { weekday: 'long' });

      this.semaine.push({
        nom: nom.charAt(0).toUpperCase() + nom.slice(1),
        date: this.formatDate(date)
      });
    }
  }


  // =========================================================
  // JOUR DE LA SEMAINE
  // =========================================================

  getJourSemaine(dateStr: string): string {

    const jours = [
      'dimanche', 'lundi', 'mardi', 'mercredi',
      'jeudi', 'vendredi', 'samedi'
    ];

    const date = new Date(dateStr + 'T00:00:00');

    if (isNaN(date.getTime())) return '';

    return jours[date.getDay()];
  }


  // =========================================================
  // NORMALISER DATE
  // =========================================================

  private normaliserDate(date: any): string {

    if (!date) return '';

    const valeur = String(date).trim();

    if (valeur.includes('T')) {
      return valeur.substring(0, 10);
    }

    return valeur.substring(0, 10);
  }

  private getDateRendezVous(rdv: any): string {
    return this.normaliserDate(
      rdv?.date ||
      rdv?.dateRendezVous ||
      rdv?.dateConsultation ||
      rdv?.dateRdv
    );
  }


  // =========================================================
  // NORMALISER HEURE
  // =========================================================

  private normaliserHeure(heure: any): string {

    if (!heure) return '';

    const valeur = String(heure).trim().toLowerCase();

    if (valeur.includes('h')) {
      const parties = valeur.split('h');
      const heures = (parties[0] || '0').trim().padStart(2, '0');
      const minutes = (parties[1] || '00').trim().padStart(2, '0');
      return heures + ':' + minutes;
    }

    if (valeur.includes(':')) {
      const parties = valeur.split(':');
      const heures = (parties[0] || '0').trim().padStart(2, '0');
      const minutes = (parties[1] || '00').trim().padStart(2, '0');
      return heures + ':' + minutes;
    }

    return valeur;
  }


  // =========================================================
  // EXTRAIRE HEURE CONSULTATION
  // =========================================================

  private extraireHeureConsultation(consultation: any): string {

    if (!consultation) return '';

    const heure =
      consultation.heure ||
      consultation.heureDebut ||
      consultation.startTime ||
      consultation.rdv?.heure ||
      consultation.rendezVous?.heure;

    if (heure) return this.normaliserHeure(heure);

    const rendezVousId =
      consultation.rdvId ||
      consultation.rendezVousId ||
      consultation.rendezVous?._id ||
      consultation.rdv?._id;

    if (rendezVousId) {
      const rendezVousLie = this.rendezVous.find(
        (rdv: any) =>
          String(rdv?._id || rdv?.id || '') === String(rendezVousId)
      );

      if (rendezVousLie?.heure) {
        return this.normaliserHeure(rendezVousLie.heure);
      }
    }

    const date = String(consultation.date || '');
    const separateur = date.indexOf('T');

    if (separateur !== -1) {
      const partieHeure = date.slice(separateur + 1);
      const correspondance = partieHeure.match(/^(\d{1,2}:\d{2})/);

      if (correspondance) {
        return this.normaliserHeure(correspondance[1]);
      }
    }

    return '';
  }

  get horairesCabinetFormulaire(): string {
    const date = this.dateSelectionnee;
    if (
      !date ||
      !this.horairesCabinetCharges ||
      this.erreurChargementHorairesCabinet ||
      this.erreurJourCabinet(date)
    ) {
      return '';
    }

    const horairesJour = this.horairesCabinetSecretaire?.[this.getJourSemaine(date)];
    const ouverture = this.normaliserHeure(horairesJour?.ouverture);
    const fermeture = this.normaliserHeure(horairesJour?.fermeture);
    if (!ouverture || !fermeture) return '';

    if (horairesJour.sansPause || !horairesJour.pauseDebut || !horairesJour.pauseFin) {
      return `${ouverture} - ${fermeture}`;
    }

    const pauseDebut = this.normaliserHeure(horairesJour.pauseDebut);
    const pauseFin = this.normaliserHeure(horairesJour.pauseFin);
    return pauseDebut && pauseFin
      ? `Matin : ${ouverture} - ${pauseDebut} / Après-midi : ${pauseFin} - ${fermeture}`
      : `${ouverture} - ${fermeture}`;
  }

  getErreurJourCabinet(date: string): string {
    if (!this.horairesCabinetCharges) {
      return 'Chargement des horaires du cabinet...';
    }
    if (this.erreurChargementHorairesCabinet || !this.horairesCabinetSecretaire) {
      return 'Impossible de vérifier les horaires du cabinet. Réessayez plus tard.';
    }
    return this.erreurJourCabinet(date);
  }

  private erreurJourCabinet(date: string): string {
    const jour = this.getJourSemaine(date);
    if (!jour) return 'Veuillez choisir une date valide.';

    const fermeturesExceptionnelles = this.horairesCabinetSecretaire.fermeturesExceptionnelles;
    const fermetureExceptionnelle =
      Array.isArray(fermeturesExceptionnelles) && fermeturesExceptionnelles.some(
        (fermeture: any) =>
          fermeture?.actif !== false &&
          this.normaliserDate(fermeture?.date) === date
      );
    if (fermetureExceptionnelle) {
      return 'Le cabinet est fermé à cette date. Veuillez en choisir une autre.';
    }

    const horairesJour = this.horairesCabinetSecretaire[jour];
    if (!horairesJour?.actif || !horairesJour.ouverture || !horairesJour.fermeture) {
      return 'Le cabinet est fermé ce jour-là. Veuillez choisir un autre jour.';
    }

    return '';
  }


  getExamenLabel(examen: any): string {

    if (!examen) return '';

    if (typeof examen === 'string') return examen;

    return String(
      examen.nom || examen.libelle || examen.examen ||
      examen.type || examen.name || ''
    );
  }


  // =========================================================
  // EXTRAIRE DONNÉES API
  // =========================================================

  private extractData(response: any): any[] {

    if (Array.isArray(response)) return response;

    if (!response || typeof response !== 'object') return [];

    const collections = [
      response.data,
      response.items,
      response.rendezVous,
      response.rendezvous,
      response.prescriptions,
      response.ordonnances,
      response.examens
    ];

    const collection = collections.find(Array.isArray);
    if (collection) return collection;

    return [];
  }


  // =========================================================
  // RÉCUPÉRER ID MÉDECIN D'UN RDV
  // =========================================================

  private getMedecinIdRdv(rdv: any): string {

    if (!rdv) return '';

    const medecin = rdv.medecin;

    if (medecin && typeof medecin === 'object') {
      return String(
        medecin._id || medecin.id ||
        medecin.userId || medecin.authId || ''
      );
    }

    if (medecin !== undefined && medecin !== null) {
      return String(medecin);
    }

    return String(rdv.medecinId || rdv.medecin_id || '');
  }

  getNomMedecinRdv(rdv: any): string {

    const medecin = rdv?.medecin;
    const nomMedecin = medecin && typeof medecin === 'object'
      ? `${medecin.prenom || ''} ${medecin.nom || ''}`.trim()
      : '';

    if (nomMedecin) return `Dr ${nomMedecin}`;

    const medecinId = this.getMedecinIdRdv(rdv);
    const medecinListe = this.medecins.find((m: any) =>
      String(m?._id || m?.id || '') === medecinId
    );

    if (medecinListe) {
      return `Dr ${medecinListe.prenom || ''} ${medecinListe.nom || ''}`.trim();
    }

    if (rdv?.medecinNom) return `Dr ${rdv.medecinNom}`;

    return 'Médecin non renseigné';
  }


  // =========================================================
  // CHARGER RENDEZ-VOUS PAR DATE
  // =========================================================

  chargerRendezVous(): void {

    if (!this.dateSelectionnee || !this.rendezVousService) {
      this.rendezVous = [];
      return;
    }

    this.rendezVousService
      .findByDate(this.dateSelectionnee)
      .subscribe({

        next: (response: any) => {

          const data = this.extractData(response);

          this.rendezVous = data.map((rdv: any) => ({
            ...rdv,
            date: this.normaliserDate(rdv?.date),
            heure: this.normaliserHeure(rdv?.heure)
          }));

          if (this.estMedecin() && this.medecinConnecteId) {

            this.rendezVous = this.rendezVous.filter((rdv: any) => {
              const medecinId = this.getMedecinIdRdv(rdv);
              return String(medecinId) === String(this.medecinConnecteId);
            });
          }

          this.mettreAJourPatientsRdv();
        },

        error: (error: HttpErrorResponse) => {
          console.error('❌ ERREUR CHARGEMENT RDV :', error);
          this.rendezVous = [];
        }
      });
  }


  // =========================================================
  // CHARGER DONNÉES MÉDECIN
  // =========================================================

  chargerDonneesMedecin(): void {

    if (!this.medecinConnecteId) {
      console.warn('⚠️ Aucun médecin connecté');
      this.rendezVous = [];
      return;
    }

    this.chargerJoursFeries();

    // RDV du médecin
    this.rendezVousService
      .findByMedecin(this.medecinConnecteId)
      .subscribe({

        next: (response: any) => {

          const data = this.extractData(response);

          const rdvNormalises = data.map((rdv: any) => ({
            ...rdv,
            date: this.normaliserDate(rdv?.date),
            heure: this.normaliserHeure(rdv?.heure)
          }));

          this.rendezVous = rdvNormalises.filter((rdv: any) => {
            const statut = this.normaliserTexte(rdv?.statut);
            return statut !== 'annule';
          });

          this.mettreAJourPatientsRdv();
          this.reconstruireVueMedecin();
        },

        error: (error: HttpErrorResponse) => {
          console.error('❌ ERREUR RDV MÉDECIN :', error);
          this.rendezVous = [];
        }
      });

    // Consultations clôturées
    this.consultationService
      .findByMedecin(this.medecinConnecteId)
      .subscribe({

        next: (response: any) => {

          const data = this.extractData(response);

          this.consultationsCloturees = data.map((c: any) => ({
            ...c,
            date: this.normaliserDate(c?.date),
            heure: this.extraireHeureConsultation(c)
          }));

          this.consultationsCloturees.sort((a: any, b: any) => {
            const dateA = new Date(`${a.date}T${a.heure || '00:00'}`).getTime();
            const dateB = new Date(`${b.date}T${b.heure || '00:00'}`).getTime();
            return dateB - dateA;
          });
        },

        error: (error: HttpErrorResponse) => {
          console.error('❌ ERREUR CONSULTATIONS CLÔTURÉES :', error);
          this.consultationsCloturees = [];
        }
      });
  }


  // =========================================================
  // CONSTRUIRE LES CRÉNEAUX DU JOUR (MÉDECIN)
  // =========================================================

  private construireCreneauxJourMedecin(): void {

    this.creneauxJourMedecin = [];

    if (!this.dateSelectionnee) return;

    const horairesJour = this.horairesCabinetSecretaire?.[
      this.getJourSemaine(this.dateSelectionnee)
    ];
    const ouverture = this.stringToMinutes(horairesJour?.ouverture);
    const fermeture = this.stringToMinutes(horairesJour?.fermeture);
    const duree = this.dureeCreneau || 20;
    const creneaux: string[] = [];

    if (
      this.jourCabinetOuvert(this.dateSelectionnee) &&
      Number.isFinite(ouverture) &&
      Number.isFinite(fermeture) &&
      fermeture > ouverture
    ) {
      for (let minutes = ouverture; minutes + duree <= fermeture; minutes += duree) {
        const heure = this.minutesToString(minutes);
        if (!this.erreurHoraireCabinet(this.dateSelectionnee, heure, duree)) {
          creneaux.push(heure);
        }
      }
    }

    const maintenant = new Date();
    const minutesMaintenant = maintenant.getHours() * 60 + maintenant.getMinutes();
    const estAujourdHui = this.dateSelectionnee === this.formatDate(maintenant);

    this.creneauxJourMedecin = creneaux.map((heure) => {

      const minutes = this.stringToMinutes(heure);
      const heureFin = this.minutesToString(minutes + duree);

      // 1. Blocages réels en base
      const blocage = this.estCreneauBloque(heure);

      if (blocage) {
        return {
          heure,
          heureFin,
          rdv: null,
          statut: 'bloque' as const,
          estActif: false,
          estPauseDejeuner: false,
          motifBlocage: blocage.motif || 'Bloqué',
          blocageId: blocage._id
        };
      }

      // 2. Chercher un RDV
      const rdv = this.getRendezVous(this.dateSelectionnee, heure);

      let statut: 'termine' | 'a_venir' | 'libre' = 'libre';
      let estActif = false;

      if (rdv) {
        const s = this.normaliserTexte(rdv.statut);

        if (s === 'effectue') {
          statut = 'termine';
        } else if (s === 'confirme' || s === 'en_attente' || s === 'nouveau') {
          statut = 'a_venir';

          // ⏰ ACTIF si :
          // - aujourd'hui
          // - RDV confirmé
          // - heure actuelle >= heure du RDV
          if (
            estAujourdHui &&
            s === 'confirme' &&
            minutesMaintenant >= minutes
          ) {
            estActif = true;
          }
        }
      }

      return {
        heure,
        heureFin,
        rdv,
        statut,
        estActif,
        estPauseDejeuner: false,
        motifBlocage: null,
        blocageId: null
      };
    });
  }


  // =========================================================
  // CHARGER DONNÉES SECRÉTAIRE
  // =========================================================

  chargerDonneesSecretaire(): void {

    this.chargerJoursFeries();
    this.chargerRendezVousTousMedecins();
  }


  private chargerRendezVousTousMedecins(): void {

    if (!this.dateSelectionnee) {
      this.rendezVous = [];
      this.creneauxJourSecretaire = [];
      return;
    }

    this.isLoadingJourSecretaire = true;

    forkJoin({
      rendezVous: this.rendezVousService.getAll().pipe(
        catchError((error: HttpErrorResponse) => {
          console.error('❌ ERREUR CHARGEMENT RENDEZ-VOUS :', error);
          return of([]);
        })
      ),
      horairesCabinet: this.http
        .get<any>('http://localhost:3000/api/horaires-cabinet')
        .pipe(catchError((error: HttpErrorResponse) => {
          console.error('❌ ERREUR CHARGEMENT HORAIRES CABINET :', error);
          return of(null);
        }))
    })
      .subscribe({

        next: ({ rendezVous, horairesCabinet }) => {

          const data = this.extractData(rendezVous);
          const dateSelectionnee = this.normaliserDate(this.dateSelectionnee);
          this.rendezVousSemaineSecretaire = data
            .map((rdv: any) => ({
              ...rdv,
              date: this.getDateRendezVous(rdv),
              heure: this.normaliserHeure(rdv?.heure)
            }))
            .filter((rdv: any) =>
              !this.medecinFiltreId ||
              this.getMedecinIdRdv(rdv) === String(this.medecinFiltreId)
            );
          this.rendezVous = this.rendezVousSemaineSecretaire
            .filter((rdv: any) => rdv.date === dateSelectionnee);

          this.mettreAJourPatientsRdv();

          this.construireVueSemaine(this.rendezVousSemaineSecretaire);
          this.construireVueMois(this.rendezVousSemaineSecretaire);
          this.construireCreneauxDepuisHorairesCabinet(horairesCabinet);
          this.calculerResumeJour();
          this.isLoadingJourSecretaire = false;
        },

        error: (error: HttpErrorResponse) => {
          console.error('❌ ERREUR RDV JOUR TOUS MÉDECINS :', error);
          this.rendezVous = [];
          this.creneauxJourSecretaire = [];
          this.isLoadingJourSecretaire = false;
        }
      });
  }

  private construireCreneauxDepuisHorairesCabinet(horairesResponse: any): void {
    const horairesCabinet = horairesResponse?.data || horairesResponse;
    if (horairesCabinet) {
      this.horairesCabinetSecretaire = horairesCabinet;
      this.horairesCabinetCharges = true;
      this.erreurChargementHorairesCabinet = false;
    }
    const jour = this.getJourSemaine(this.dateSelectionnee);
    const horairesJour = horairesCabinet?.[jour];
    const dateFermee = Array.isArray(horairesCabinet?.fermeturesExceptionnelles) &&
      horairesCabinet.fermeturesExceptionnelles.some((fermeture: any) =>
        this.normaliserDate(fermeture?.date) === this.dateSelectionnee
      );
    const heures = new Set<string>();

    if (horairesJour?.actif && !dateFermee) {
      const ouverture = this.stringToMinutes(horairesJour.ouverture);
      const fermeture = this.stringToMinutes(horairesJour.fermeture);
      const duree = this.dureeCreneau || 20;
      const pauseDebut = horairesJour.sansPause || !horairesJour.pauseDebut
        ? null
        : this.stringToMinutes(horairesJour.pauseDebut);
      const pauseFin = horairesJour.sansPause || !horairesJour.pauseFin
        ? null
        : this.stringToMinutes(horairesJour.pauseFin);

      if (fermeture > ouverture) {
        for (let minutes = ouverture; minutes < fermeture; minutes += duree) {
          if (pauseDebut !== null && pauseFin !== null &&
              minutes < pauseFin && minutes + duree > pauseDebut) {
            continue;
          }
          heures.add(this.minutesToString(minutes));
        }
      }
    }

    const rendezVousParHeure = new Map<string, any[]>();
    for (const rdv of this.rendezVous) {
      if (!rdv.heure) continue;
      heures.add(rdv.heure);
      const rendezVousHeure = rendezVousParHeure.get(rdv.heure) || [];
      rendezVousHeure.push(rdv);
      rendezVousParHeure.set(rdv.heure, rendezVousHeure);
    }

    this.creneauxJourSecretaire = Array.from(heures)
      .sort((a, b) => this.stringToMinutes(a) - this.stringToMinutes(b))
      .flatMap((heure) => {
        const rendezVousHeure = rendezVousParHeure.get(heure) || [];
        if (rendezVousHeure.length === 0) {
          return [{ heure, rdv: null, statut: 'libre' as const }];
        }

        return rendezVousHeure.map((rdv) => {
          const statutNorm = this.normaliserTexte(rdv.statut);
          let statut: 'termine' | 'a_venir' | 'en_attente' | 'bloque' | 'libre' = 'libre';

          if (statutNorm === 'effectue') {
            statut = 'termine';
          } else if (this.isRdvEnAttente(rdv)) {
            statut = 'en_attente';
          } else if (statutNorm === 'confirme') {
            statut = 'a_venir';
          }

          return { heure, rdv, statut };
        });
      });
  }

  get heuresAgendaSecretaire(): number[] {
    const jours = this.semaineMedecin
      .map((jour) => this.horairesCabinetSecretaire?.[this.getJourSemaine(jour.date)])
      .filter((jour: any) => jour?.actif && jour.ouverture && jour.fermeture);

    const ouvertures = jours.map((jour: any) =>
      this.stringToMinutes(jour.ouverture)
    );
    const fermetures = jours.map((jour: any) =>
      this.stringToMinutes(jour.fermeture)
    );

    if (ouvertures.length === 0) {
      return this.heuresAgenda;
    }

    const ouverture = Math.min(...ouvertures);
    const fermeture = Math.max(...fermetures);
    const premiereHeure = Math.floor(ouverture / 60);
    const derniereHeure = Math.ceil(fermeture / 60);

    return Array.from(
      { length: Math.max(1, derniereHeure - premiereHeure) },
      (_, index) => premiereHeure + index
    );
  }

  getPauseCabinetPourJour(date: string): { label: string; style: { top: string; height: string } } | null {
    if (!this.jourCabinetOuvert(date)) return null;

    const horairesJour = this.horairesCabinetSecretaire?.[this.getJourSemaine(date)];
    if (
      horairesJour?.sansPause ||
      !horairesJour?.pauseDebut ||
      !horairesJour?.pauseFin
    ) {
      return null;
    }

    const pauseDebut = this.stringToMinutes(horairesJour.pauseDebut);
    const pauseFin = this.stringToMinutes(horairesJour.pauseFin);
    const premiereHeure = (this.heuresAgendaSecretaire[0] || 8) * 60;
    const derniereHeure =
      premiereHeure + this.heuresAgendaSecretaire.length * 60;
    const debutVisible = Math.max(pauseDebut, premiereHeure);
    const finVisible = Math.min(pauseFin, derniereHeure);

    if (
      !Number.isFinite(pauseDebut) ||
      !Number.isFinite(pauseFin) ||
      pauseFin <= pauseDebut ||
      finVisible <= debutVisible
    ) {
      return null;
    }

    return {
      label: `Pause · ${horairesJour.pauseDebut} – ${horairesJour.pauseFin}`,
      style: {
        top: `${debutVisible - premiereHeure}px`,
        height: `${finVisible - debutVisible}px`
      }
    };
  }

  get joursAffichesSecretaire(): typeof this.semaineMedecin {
    if (this.vuePeriode === 'jour') {
      return this.semaineMedecin.filter((jour) => jour.date === this.dateSelectionnee);
    }

    return this.semaineMedecin;
  }

  get colonnesAgendaSecretaire(): string {
    return `52px repeat(${Math.max(1, this.joursAffichesSecretaire.length)}, minmax(88px, 1fr))`;
  }

  jourCabinetOuvert(date: string): boolean {
    const horaires = this.horairesCabinetSecretaire?.[this.getJourSemaine(date)];
    const fermetureExceptionnelle = this.horairesCabinetSecretaire?.fermeturesExceptionnelles
      ?.some((fermeture: any) => this.normaliserDate(fermeture?.date) === date);

    return !!horaires?.actif && !fermetureExceptionnelle;
  }

  afficherEtatVideAgenda(date: string): boolean {
    const jour = this.getJourSemaine(date);
    return jour !== 'vendredi' && jour !== 'samedi';
  }

  getHorairesCabinetPourJour(date: string): { label: string; style: { top: string; height: string } } | null {
    if (!this.jourCabinetOuvert(date)) return null;

    const horaires = this.horairesCabinetSecretaire?.[this.getJourSemaine(date)];
    const ouverture = this.stringToMinutes(horaires?.ouverture);
    const fermeture = this.stringToMinutes(horaires?.fermeture);
    const premiereHeure = (this.heuresAgendaSecretaire[0] || 8) * 60;
    const derniereHeure = premiereHeure + this.heuresAgendaSecretaire.length * 60;
    const debutVisible = Math.max(ouverture, premiereHeure);
    const finVisible = Math.min(fermeture, derniereHeure);

    if (
      !Number.isFinite(ouverture) ||
      !Number.isFinite(fermeture) ||
      fermeture <= ouverture ||
      finVisible <= debutVisible
    ) {
      return null;
    }

    return {
      label: `Ouvert · ${horaires.ouverture} – ${horaires.fermeture}`,
      style: {
        top: `${debutVisible - premiereHeure}px`,
        height: `${finVisible - debutVisible}px`
      }
    };
  }

  getFermetureCabinetPourJour(date: string): { style: { top: string; height: string } } | null {
    if (!this.jourCabinetOuvert(date)) return null;

    const horaires = this.horairesCabinetSecretaire?.[this.getJourSemaine(date)];
    const fermeture = this.stringToMinutes(horaires?.fermeture);
    const premiereHeure = (this.heuresAgendaSecretaire[0] || 8) * 60;
    const derniereHeure = premiereHeure + this.heuresAgendaSecretaire.length * 60;
    const debutFermeture = Math.max(fermeture, premiereHeure);

    if (!Number.isFinite(fermeture) || fermeture >= derniereHeure) return null;

    return {
      style: {
        top: `${debutFermeture - premiereHeure}px`,
        height: `${derniereHeure - debutFermeture}px`
      }
    };
  }

  getPositionRendezVousSecretaire(rdv: any): { [key: string]: string } {
    const premiereHeure = this.heuresAgendaSecretaire[0] || 8;
    const debutRdv = this.stringToMinutes(this.normaliserHeure(rdv?.heure));
    const duree = Number(rdv?.duree || rdv?.dureeMinutes || 30);
    const top = Math.max(0, debutRdv - premiereHeure * 60);
    const hauteur = Math.max(26, duree);

    return {
      top: `${top}px`,
      height: `${hauteur}px`
    };
  }

  ouvrirDetailsRendezVousSecretaire(rdv: any): void {
    this.rendezVousSelectionneSecretaire = rdv;
    this.afficherFormulaireReportSecretaire = false;
  }

  fermerDetailsRendezVousSecretaire(): void {
    this.rendezVousSelectionneSecretaire = null;
    this.afficherFormulaireReportSecretaire = false;
  }

  preparerReportRendezVousSecretaire(): void {
    if (!this.rendezVousSelectionneSecretaire) return;

    this.dateReportSecretaire = this.getDateRendezVous(this.rendezVousSelectionneSecretaire);
    this.heureReportSecretaire = this.rendezVousSelectionneSecretaire.heure;
    this.afficherFormulaireReportSecretaire = true;
  }

  getErreurHoraireReportCabinet(): string {
    const dureeRendezVous = Number(
      this.rendezVousSelectionneSecretaire?.duree ||
      this.rendezVousSelectionneSecretaire?.dureeMinutes ||
      30
    );

    return this.erreurHoraireCabinet(
      this.dateReportSecretaire,
      this.heureReportSecretaire,
      dureeRendezVous
    );
  }

  erreurHoraireCabinet(date: string, heure: string, duree: number): string {
    if (!this.horairesCabinetCharges) {
      return 'Chargement des horaires du cabinet...';
    }
    if (this.erreurChargementHorairesCabinet || !this.horairesCabinetSecretaire) {
      return 'Impossible de vérifier les horaires du cabinet. Réessayez plus tard.';
    }

    const erreurJour = this.erreurJourCabinet(date);
    if (erreurJour) return erreurJour;
    if (!heure) return '';
    const horairesJour = this.horairesCabinetSecretaire[
      this.getJourSemaine(date)
    ];

    const debut = this.stringToMinutes(this.normaliserHeure(heure));
    const ouverture = this.stringToMinutes(horairesJour.ouverture);
    const fermeture = this.stringToMinutes(horairesJour.fermeture);
    if (
      !Number.isFinite(debut) ||
      !Number.isFinite(ouverture) ||
      !Number.isFinite(fermeture) ||
      !Number.isFinite(duree) ||
      duree <= 0 ||
      fermeture <= ouverture ||
      debut < ouverture ||
      debut + duree > fermeture
    ) {
      return 'Cette heure est en dehors des horaires du cabinet.';
    }

    if (!horairesJour.sansPause && horairesJour.pauseDebut && horairesJour.pauseFin) {
      const pauseDebut = this.stringToMinutes(horairesJour.pauseDebut);
      const pauseFin = this.stringToMinutes(horairesJour.pauseFin);
      if (
        Number.isFinite(pauseDebut) &&
        Number.isFinite(pauseFin) &&
        pauseFin > pauseDebut &&
        debut < pauseFin &&
        debut + duree > pauseDebut
      ) {
        return 'La clinique est en pause à cette heure. Veuillez choisir un autre horaire.';
      }
    }

    return '';
  }

  enregistrerReportRendezVousSecretaire(): void {
    const rdv = this.rendezVousSelectionneSecretaire;
    if (!rdv?._id || !this.dateReportSecretaire || !this.heureReportSecretaire) return;

    const erreurHoraire = this.getErreurHoraireReportCabinet();
    if (erreurHoraire) {
      alert(erreurHoraire);
      return;
    }

    this.rendezVousService.update(rdv._id, {
      date: this.dateReportSecretaire,
      heure: this.normaliserHeure(this.heureReportSecretaire)
    }).subscribe({
      next: () => {
        this.fermerDetailsRendezVousSecretaire();
        this.chargerRendezVousTousMedecins();
        alert('Rendez-vous reporté avec succès.');
      },
      error: (error: HttpErrorResponse) => {
        console.error('❌ ERREUR REPORT RENDEZ-VOUS :', error);
        alert(error.error?.message || 'Erreur lors du report du rendez-vous.');
      }
    });
  }


  private calculerResumeJour(): void {

    const tous = this.rendezVous;

    this.resumeJour = {
      total: tous.length,
      confirmes: tous.filter((r: any) =>
        this.normaliserTexte(r.statut) === 'confirme').length,
      enAttente: tous.filter((r: any) =>
        this.isRdvEnAttente(r)).length,
      termines: tous.filter((r: any) =>
        this.normaliserTexte(r.statut) === 'effectue').length,
      annules: tous.filter((r: any) =>
        this.normaliserTexte(r.statut) === 'annule').length
    };

    const datesDeLaSemaine = new Set(this.semaineMedecin.map((jour) => jour.date));
    this.alerteRdvAConfirmer = this.rendezVousSemaineSecretaire.filter((rdv: any) =>
      datesDeLaSemaine.has(this.getDateRendezVous(rdv)) && this.isRdvEnAttente(rdv)
    );
  }


  changerMedecinFiltre(): void {

    this.medecinFiltre = this.medecins.find(
      (m: any) => String(m._id) === String(this.medecinFiltreId)
    ) || null;

    this.chargerRendezVousTousMedecins();
  }


  // =========================================================
  // DRAG & DROP (SECRÉTAIRE)
  // =========================================================

  onDragStart(event: DragEvent, creneau: any): void {

    if (!creneau.rdv || creneau.statut === 'termine' || creneau.statut === 'bloque') {
      event.preventDefault();
      return;
    }

    event.dataTransfer?.setData(
      'text/plain',
      JSON.stringify({
        rdvId: creneau.rdv._id,
        ancienneHeure: creneau.heure
      })
    );

    event.dataTransfer!.effectAllowed = 'move';
  }


  onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
  }


  onDrop(event: DragEvent, nouvelleHeure: string): void {

    event.preventDefault();

    const raw = event.dataTransfer?.getData('text/plain');
    if (!raw) return;

    let payload: { rdvId: string; ancienneHeure: string };
    try {
      payload = JSON.parse(raw);
    } catch {
      return;
    }

    if (payload.ancienneHeure === nouvelleHeure) return;

    if (this.getRendezVous(this.dateSelectionnee, nouvelleHeure)) {
      alert('Ce créneau est déjà occupé.');
      return;
    }

    this.rendezVousService
      .update(payload.rdvId, { heure: nouvelleHeure })
      .subscribe({
        next: () => {
          this.chargerRendezVousTousMedecins();
          alert('Rendez-vous déplacé avec succès.');
        },
        error: (error: HttpErrorResponse) => {
          console.error('❌ ERREUR DÉPLACEMENT :', error);
          alert('Erreur lors du déplacement.');
        }
      });
  }


  // =========================================================
  // DÉTAILS CONSULTATION
  // =========================================================

  ouvrirDetailsConsultation(consultation: any): void {

    if (!consultation) return;

    this.consultationSelectionnee = consultation;
    this.showConsultationDetailsModal = true;
    this.chargerExamensEtOrdonnance(consultation);
  }


  fermerDetailsConsultation(): void {
    this.showConsultationDetailsModal = false;
    this.consultationSelectionnee = null;
  }


  // =========================================================
  // CHARGER DONNÉES PATIENT
  // =========================================================

  chargerDonneesPatient(): void {

    if (!this.patientConnecteId) {
      console.warn('⚠️ Aucun patient connecté');
      return;
    }

    this.rendezVousService
      .findAVenirByPatient(this.patientConnecteId)
      .subscribe({

        next: (response: any) => {

          const liste = this.extractData(response)
            .map((rdv: any) => ({
              ...rdv,
              date: this.normaliserDate(rdv?.date),
              heure: this.normaliserHeure(rdv?.heure)
            }));

          liste.sort((a: any, b: any) => {
            const dateA = new Date(a.date + 'T' + a.heure).getTime();
            const dateB = new Date(b.date + 'T' + b.heure).getTime();
            return dateA - dateB;
          });

          this.rendezVousAVenir = liste;
          this.rendezVous = this.rendezVousAVenir;
          this.mettreAJourPatientsRdv();
        },

        error: (error: HttpErrorResponse) => {
          console.error('❌ ERREUR RDV À VENIR PATIENT :', error);
          this.rendezVousAVenir = [];
          this.rendezVous = [];
        }
      });

    this.rendezVousService
      .findHistoriqueByPatient(this.patientConnecteId)
      .subscribe({

        next: (response: any) => {

          const liste = this.extractData(response)
            .map((rdv: any) => ({
              ...rdv,
              date: this.normaliserDate(rdv?.date),
              heure: this.normaliserHeure(rdv?.heure)
            }));

          liste.sort((a: any, b: any) => {
            const dateA = new Date(a.date + 'T' + a.heure).getTime();
            const dateB = new Date(b.date + 'T' + b.heure).getTime();
            return dateB - dateA;
          });

          this.rendezVousHistorique = liste;
          this.mettreAJourPatientsRdv();
        },

        error: (error: HttpErrorResponse) => {
          console.error('❌ ERREUR HISTORIQUE RDV PATIENT :', error);
          this.rendezVousHistorique = [];
        }
      });
  }


  // =========================================================
  // GET RENDEZ-VOUS POUR DATE + HEURE
  // =========================================================

  getRendezVous(date: string, heure: string): any | null {

    if (!date || !heure) return null;

    if (!this.rendezVous || this.rendezVous.length === 0) return null;

    const dateRecherchee = this.normaliserDate(date);
    const heureRecherchee = this.normaliserHeure(heure);

    const rdv = this.rendezVous.find((r: any) => {

      const dateRdv = this.normaliserDate(r?.date);
      const heureRdv = this.normaliserHeure(r?.heure);

      if (dateRdv !== dateRecherchee || heureRdv !== heureRecherchee) {
        return false;
      }

      if (this.estMedecin() && this.medecinConnecteId) {
        const medecinId = this.getMedecinIdRdv(r);
        return String(medecinId) === String(this.medecinConnecteId);
      }

      return true;
    });

    return rdv || null;
  }


    chargerCreneauxCabinet(): void {
    this.creneauxCabinetFormulaire = [];
    this.groupesCreneauxCabinetFormulaire = [];
    this.heureSelectionnee = '';
    this.dureeCreneauFormulaire = this.dureeCreneau;

    if (
      !this.medecinId ||
      !this.dateSelectionnee ||
      !this.horairesCabinetCharges ||
      this.erreurChargementHorairesCabinet ||
      this.erreurJourCabinet(this.dateSelectionnee) ||
      this.getErreurJourMedecin(this.dateSelectionnee)
    ) {
      return;
    }

    this.creneauxCabinetFormulaire = this.genererCreneauxCabinet(this.dateSelectionnee);

    this.groupesCreneauxCabinetFormulaire = this.medecinADesHoraires
      ? this.grouperCreneauxMedecin(this.creneauxCabinetFormulaire)
      : this.grouperCreneauxCabinet(this.dateSelectionnee, this.creneauxCabinetFormulaire);
  }

  private genererCreneauxCabinet(date: string): string[] {
    const horairesJour = this.horairesCabinetSecretaire?.[this.getJourSemaine(date)];
    if (
      !this.jourCabinetOuvert(date) ||
      !horairesJour?.ouverture ||
      !horairesJour?.fermeture
    ) return [];

    const ouverture = this.stringToMinutes(horairesJour.ouverture);
    const fermeture = this.stringToMinutes(horairesJour.fermeture);
    const duree = this.dureeCreneauFormulaire;
    if (
      !Number.isFinite(ouverture) ||
      !Number.isFinite(fermeture) ||
      !Number.isFinite(duree) ||
      fermeture <= ouverture ||
      duree <= 0
    ) {
      return [];
    }

    const maintenant = new Date();
    const estAujourdhui = date === this.formatDate(maintenant);
    const minutesActuelles = maintenant.getHours() * 60 + maintenant.getMinutes();
    const creneaux: string[] = [];

    let plages: [number, number][];

    if (this.medecinADesHoraires) {
      plages = this.plagesMedecin(this.getHorairesMedecinJour(date));
    } else {
      const pauseDebut = !horairesJour.sansPause && horairesJour.pauseDebut
        ? this.stringToMinutes(horairesJour.pauseDebut) : null;
      const pauseFin = !horairesJour.sansPause && horairesJour.pauseFin
        ? this.stringToMinutes(horairesJour.pauseFin) : null;

      plages = (
        pauseDebut !== null && pauseFin !== null &&
        Number.isFinite(pauseDebut) && Number.isFinite(pauseFin) &&
        pauseDebut > ouverture && pauseFin > pauseDebut && pauseFin < fermeture
      )
        ? [[ouverture, pauseDebut], [pauseFin, fermeture]]
        : [[ouverture, fermeture]];
    }

    for (const [debut, fin] of plages) {
      for (let minutes = debut; minutes + duree <= fin; minutes += duree) {
        if (estAujourdhui && minutes <= minutesActuelles) continue;

        const heure = this.minutesToString(minutes);
        if (this.creneauPris(date, heure)) continue;
        if (!this.erreurHoraireCabinet(date, heure, duree)) {
          creneaux.push(heure);
        }
      }
    }

    return creneaux;
  }

  changerMedecin(): void {
    this.heureSelectionnee = '';
 console.log('✅ jours disponibles :', this.planningMedecinFormulaire);
    if (this.medecinADesHoraires && this.getErreurJourMedecin(this.dateSelectionnee)) {
      const prochaine = this.prochaineDateDisponible(this.dateSelectionnee);
      if (prochaine) this.dateSelectionnee = prochaine;
    }

    this.chargerRdvMedecinFormulaire();
  }

  changerDateFormulaire(): void {
    this.heureSelectionnee = '';
    this.chargerCreneauxCabinet();
  }

  selectionnerHeure(heure: string): void {
    const erreurHoraire = this.erreurHoraireFormulaire(
      this.dateSelectionnee,
      heure,
      this.dureeCreneauFormulaire
    );
    if (erreurHoraire) {
      alert(erreurHoraire);
      return;
    }

    this.heureSelectionnee = this.normaliserHeure(heure);
  }

  fermerFormulaire(): void {
    this.showRdvForm = false;
    this.rendezVousEnReportPatient = null;
    this.heureSelectionnee = '';
    this.creneauxCabinetFormulaire = [];
    this.groupesCreneauxCabinetFormulaire = [];
    this.rdvMedecinFormulaire = [];
  }

  private enregistrerReportRendezVousPatient(): void {
    const rdv = this.rendezVousEnReportPatient;
    if (!rdv?._id || !this.dateSelectionnee || !this.heureSelectionnee) {
      alert('Veuillez choisir une date et une heure disponibles.');
      return;
    }

    const erreurHoraire = this.erreurHoraireFormulaire(
      this.dateSelectionnee,
      this.heureSelectionnee,
      this.dureeCreneauFormulaire
    );
    if (erreurHoraire) {
      alert(erreurHoraire);
      return;
    }

    if (!this.creneauxCabinetFormulaire.includes(this.heureSelectionnee)) {
      alert('Ce créneau n’est plus disponible. Veuillez en choisir un autre.');
      this.chargerRdvMedecinFormulaire();
      return;
    }

    this.rendezVousService.update(rdv._id, {
      date: this.dateSelectionnee,
      heure: this.normaliserHeure(this.heureSelectionnee)
    }).subscribe({
      next: () => {
        this.fermerFormulaire();
        this.chargerDonneesPatient();
        alert('Votre rendez-vous a été reporté avec succès.');
      },
      error: (error: HttpErrorResponse) => {
        console.error('❌ ERREUR REPORT RENDEZ-VOUS PATIENT :', error);
        alert(error.error?.message || 'Erreur lors du report du rendez-vous.');
      }
    });
  }
    // =========================================================
  // HORAIRES DU MÉDECIN (formulaire de prise de RDV)
  // =========================================================

  private readonly JOURS_SEMAINE = [
    'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'
  ];

  private rdvMedecinFormulaire: { date: string; heure: string }[] = [];

  get medecinFormulaire(): any {
    return this.tousLesMedecins.find(
      (m: any) => String(m?._id || m?.id || '') === String(this.medecinId)
    ) || null;
  }

  private get medecinADesHoraires(): boolean {
    return !!this.medecinFormulaire?.horairesRecurrents;
  }

  private getHorairesMedecinJour(date: string): any | null {
    return this.medecinFormulaire?.horairesRecurrents?.[this.getJourSemaine(date)] || null;
  }

  private plagesMedecin(horaires: any): [number, number][] {
    const plages: [number, number][] = [];
    const ajouter = (debut: any, fin: any) => {
      if (!debut || !fin) return;
      const a = this.stringToMinutes(this.normaliserHeure(debut));
      const b = this.stringToMinutes(this.normaliserHeure(fin));
      if (Number.isFinite(a) && Number.isFinite(b) && b > a) plages.push([a, b]);
    };
    ajouter(horaires?.matinDebut, horaires?.matinFin);
    ajouter(horaires?.apresMidiDebut, horaires?.apresMidiFin);
    return plages;
  }

  get planningMedecinFormulaire(): { jour: string; horaires: string }[] {
    const h = this.medecinFormulaire?.horairesRecurrents;
    if (!h) return [];

    return this.JOURS_SEMAINE
      .filter((jour) => h[jour]?.actif)
      .map((jour) => ({
        jour,
        horaires: this.plagesMedecin(h[jour])
          .map(([d, f]) => `${this.minutesToString(d)}–${this.minutesToString(f)}`)
          .join(' / ')
      }));
  }

  getErreurJourMedecin(date: string): string {
    if (!this.medecinId || !date || !this.medecinADesHoraires) return '';

    if (!this.getHorairesMedecinJour(date)?.actif) {
      const m = this.medecinFormulaire;
      const jours = this.planningMedecinFormulaire.map((p) => p.jour).join(', ');
      return `Dr ${m?.prenom || ''} ${m?.nom || ''} ne consulte pas ce jour-là.` +
        (jours ? ` Jours disponibles : ${jours}.` : '');
    }
    return '';
  }

  getErreurJourFormulaire(date: string): string {
    return this.getErreurJourMedecin(date) || this.getErreurJourCabinet(date);
  }

  erreurHoraireFormulaire(date: string, heure: string, duree: number): string {
    const erreurMedecin = this.getErreurJourMedecin(date);
    if (erreurMedecin) return erreurMedecin;

    const erreurCabinet = this.erreurHoraireCabinet(date, heure, duree);
    if (erreurCabinet) return erreurCabinet;

    if (heure && this.medecinADesHoraires) {
      const debut = this.stringToMinutes(this.normaliserHeure(heure));
      const plages = this.plagesMedecin(this.getHorairesMedecinJour(date));
      const dansPlage = plages.some(([a, b]) => debut >= a && debut + duree <= b);
      if (!dansPlage) return 'Cette heure est en dehors des horaires du médecin.';
    }

    if (heure && this.creneauPris(date, this.normaliserHeure(heure))) {
      return 'Ce créneau est déjà réservé.';
    }
    return '';
  }

  private creneauPris(date: string, heure: string): boolean {
    return this.rdvMedecinFormulaire.some((r) => r.date === date && r.heure === heure);
  }

    private chargerRdvMedecinFormulaire(): void {
    this.rdvMedecinFormulaire = [];
    if (!this.medecinId) {
      this.chargerCreneauxCabinet();
      return;
    }

    this.rendezVousService.findCreneauxPris(this.medecinId).subscribe({
      next: (creneaux) => {
        this.rdvMedecinFormulaire = (creneaux || []).map((c) => ({
          date: this.normaliserDate(c.date),
          heure: this.normaliserHeure(c.heure)
        }));
        this.chargerCreneauxCabinet();
      },
      error: (error: HttpErrorResponse) => {
        console.error('❌ ERREUR CRÉNEAUX PRIS :', error);
        this.chargerCreneauxCabinet();
      }
    });
  }
  private prochaineDateDisponible(aPartirDe?: string, jourCible?: string): string {
    const debut = new Date((aPartirDe || this.formatDate(new Date())) + 'T00:00:00');
    for (let i = 0; i < 60; i++) {
      const d = new Date(debut);
      d.setDate(debut.getDate() + i);
      const dateStr = this.formatDate(d);

      if (jourCible && this.getJourSemaine(dateStr) !== jourCible) continue;
      if (!this.getErreurJourMedecin(dateStr) && !this.erreurJourCabinet(dateStr)) {
        return dateStr;
      }
    }
    return '';
  }

  allerAuProchainJour(jour: string): void {
    const date = this.prochaineDateDisponible(this.formatDate(new Date()), jour);
    if (date) {
      this.dateSelectionnee = date;
      this.changerDateFormulaire();
    }
  }

  private grouperCreneauxMedecin(creneaux: string[]): { label: string; creneaux: string[] }[] {
    const plages = this.plagesMedecin(this.getHorairesMedecinJour(this.dateSelectionnee));

    return plages
      .map(([debut, fin], index) => ({
        label: `${plages.length > 1 ? (index === 0 ? 'Matin' : 'Après-midi') : 'Horaires'} · ` +
               `${this.minutesToString(debut)}–${this.minutesToString(fin)}`,
        creneaux: creneaux.filter((heure) => {
          const m = this.stringToMinutes(heure);
          return m >= debut && m < fin;
        })
      }))
      .filter((groupe) => groupe.creneaux.length > 0);
  }

 
  private grouperCreneauxCabinet(
    date: string,
    creneaux: string[]
  ): { label: string; creneaux: string[] }[] {
    const horairesJour =
      this.horairesCabinetSecretaire?.[this.getJourSemaine(date)];
    const ouverture = this.normaliserHeure(horairesJour?.ouverture);
    const fermeture = this.normaliserHeure(horairesJour?.fermeture);
    const pauseDebut = this.normaliserHeure(horairesJour?.pauseDebut);
    const pauseFin = this.normaliserHeure(horairesJour?.pauseFin);

    if (
      horairesJour?.sansPause ||
      !ouverture ||
      !fermeture ||
      !pauseDebut ||
      !pauseFin
    ) {
      return [{ label: '', creneaux }];
    }

    const ouvertureMinutes = this.stringToMinutes(ouverture);
    const fermetureMinutes = this.stringToMinutes(fermeture);
    const pauseDebutMinutes = this.stringToMinutes(pauseDebut);
    const pauseFinMinutes = this.stringToMinutes(pauseFin);
    if (
      !Number.isFinite(ouvertureMinutes) ||
      !Number.isFinite(fermetureMinutes) ||
      !Number.isFinite(pauseDebutMinutes) ||
      !Number.isFinite(pauseFinMinutes) ||
      pauseDebutMinutes <= ouvertureMinutes ||
      pauseFinMinutes <= pauseDebutMinutes ||
      pauseFinMinutes >= fermetureMinutes
    ) {
      return [{ label: '', creneaux }];
    }

    const matin = creneaux.filter(
      (heure) => this.stringToMinutes(heure) < pauseDebutMinutes
    );
    const apresMidi = creneaux.filter(
      (heure) => this.stringToMinutes(heure) >= pauseFinMinutes
    );

    return [
      {
        label: `Matin · ${ouverture}–${pauseDebut}`,
        creneaux: matin
      },
      {
        label: `Après-midi · ${pauseFin}–${fermeture}`,
        creneaux: apresMidi
      }
    ].filter((groupe) => groupe.creneaux.length > 0);
  }

  // =========================================================
  // CHANGER DATE
  // =========================================================

  changerDate(): void {

    this.genererSemaine();

    if (this.mode === 'medecin') {

      if (this.medecinConnecteId) {
        this.chargerBlocagesJour().then(() => {
          this.chargerDonneesMedecin();
        });
      } else {
        this.chargerRendezVous();
      }

      this.reconstruireVueMedecin();

    } else if (this.mode === 'secretaire') {
      this.chargerRendezVousTousMedecins();

    } else {
      this.chargerDonneesPatient();
    }
  }


  // =========================================================
  // DATE PRÉCÉDENTE / SUIVANTE
  // =========================================================

  changerDatePrecedente(): void {

    const date = new Date(this.dateSelectionnee + 'T00:00:00');
    if (isNaN(date.getTime())) return;

    if (this.vuePeriode === 'mois') {
      date.setMonth(date.getMonth() - 1);
    } else {
      date.setDate(date.getDate() - (this.vuePeriode === 'semaine' ? 7 : 1));
    }
    this.dateSelectionnee = this.formatDate(date);
    this.changerDate();
  }


  changerDateSuivante(): void {

    const date = new Date(this.dateSelectionnee + 'T00:00:00');
    if (isNaN(date.getTime())) return;

    if (this.vuePeriode === 'mois') {
      date.setMonth(date.getMonth() + 1);
    } else {
      date.setDate(date.getDate() + (this.vuePeriode === 'semaine' ? 7 : 1));
    }
    this.dateSelectionnee = this.formatDate(date);
    this.changerDate();
  }


  // =========================================================
  // CONVERSIONS TEMPS
  // =========================================================

  private stringToMinutes(time: string): number {

    if (!time) return 0;

    const [hours, minutes] = time.split(':').map(Number);

    return hours * 60 + minutes;
  }


  private minutesToString(minutes: number): string {

    const h = Math.floor(minutes / 60).toString().padStart(2, '0');
    const m = (minutes % 60).toString().padStart(2, '0');

    return `${h}:${m}`;
  }


  // =========================================================
  // CRÉNEAU DISPONIBLE / LIBRE
  // =========================================================

  isCreneauDisponible(date: string, heure: string): boolean {
    return !this.getRendezVous(date, heure);
  }


  isCreneauLibre(heure: string): boolean {

    return !this.rendezVous.some((rdv: any) => {
      return (
        this.normaliserHeure(rdv?.heure) === this.normaliserHeure(heure)
      );
    });
  }


  // =========================================================
  // SÉLECTIONNER CRÉNEAU PLANNING
  // =========================================================

  selectionnerCreneauPlanning(creneau: string): void {

    if (!this.isConnected) {
      alert('Vous devez être connecté.');
      return;
    }

    if (!this.peutPrendreRdv()) {
      alert('Votre rôle ne permet pas de prendre un rendez-vous.');
      return;
    }

    if (!this.isCreneauDisponible(this.dateSelectionnee, creneau)) {
      alert('Ce créneau est déjà réservé.');
      return;
    }

    this.heureSelectionnee = this.normaliserHeure(creneau);
    this.ouvrirPriseRdv();
    this.heureSelectionnee = this.normaliserHeure(creneau);
  }


  // =========================================================
  // RÉCUPÉRER UTILISATEUR
  // =========================================================

  recupererUtilisateurConnecte(): void {

    if (!isPlatformBrowser(this.platformId)) return;

    let user = this.authService.getCurrentUser();

    if (!user) {
      const storedUser = localStorage.getItem('auth_user');
      if (storedUser) {
        try {
          user = JSON.parse(storedUser);
          this.authService.setCurrentUser(user);
        } catch (error) {
          console.error('Erreur lecture utilisateur :', error);
        }
      }
    }

    if (!user) {
      this.isConnected = false;
      this.userId = '';
      this.userNom = '';
      this.userPrenom = '';
      this.userEmail = '';
      this.userNomComplet = '';
      this.userRole = '';
      this.patientConnecteId = '';
      this.patientConnecte = null;
      this.medecinConnecteId = '';
      this.medecinConnecte = null;
      return;
    }

    this.isConnected = true;

    this.userId = user._id || user.id || user.authId || '';
    this.userNom = user.nom || user.lastName || '';
    this.userPrenom = user.prenom || user.firstName || '';
    this.userEmail = user.email || '';
    this.userRole = this.normaliserRole(user.role || user.roles || '');
    this.userNomComplet = `${this.userPrenom} ${this.userNom}`.trim();

    if (!this.userNomComplet) {
      this.userNomComplet = this.userEmail || 'Utilisateur';
    }

    if (this.estPatient()) {
      this.trouverPatientConnecte();
    } else if (this.estMedecin()) {
      this.trouverMedecinConnecte();
    }
  }


  private trouverMedecinConnecte(): void {

    if (!this.userId || !this.medecins.length) return;

    const medecin = this.medecins.find((m: any) => {
      const ids = [
        m?.userId, m?.authId, m?.utilisateurId,
        m?.user?._id, m?.user?.id, m?.user?.authId,
        m?.authentification?._id, m?.authentification?.id
      ];
      return ids.some((id: any) => id && String(id) === String(this.userId));
    });

    if (medecin) {
      this.medecinConnecte = medecin;
      this.medecinConnecteId = medecin._id || medecin.id || '';
      return;
    }

    if (this.userEmail) {
      const medecinParEmail = this.medecins.find((m: any) => {
        const email = m?.email || m?.user?.email || m?.authentification?.email || '';
        return String(email).trim().toLowerCase() ===
          String(this.userEmail).trim().toLowerCase();
      });

      if (medecinParEmail) {
        this.medecinConnecte = medecinParEmail;
        this.medecinConnecteId = medecinParEmail._id || medecinParEmail.id || '';
        return;
      }
    }

    this.medecinConnecteId = '';
    this.medecinConnecte = null;
  }


  private trouverPatientConnecte(): void {

    if (!this.userId || !this.patients.length) return;

    const patient = this.patients.find((p: any) => {
      const ids = [
        p?.userId, p?.authId, p?.utilisateurId,
        p?.user?._id, p?.user?.id, p?.user?.authId,
        p?.authentification?._id, p?.authentification?.id
      ];
      return ids.some((id: any) => id && String(id) === String(this.userId));
    });

    if (patient) {
      this.patientConnecte = patient;
      this.patientConnecteId = patient._id || patient.id || '';
      return;
    }

    if (this.userEmail) {
      const patientParEmail = this.patients.find((p: any) => {
        const email = p?.email || p?.user?.email || p?.authentification?.email || '';
        return String(email).trim().toLowerCase() ===
          String(this.userEmail).trim().toLowerCase();
      });

      if (patientParEmail) {
        this.patientConnecte = patientParEmail;
        this.patientConnecteId = patientParEmail._id || patientParEmail.id || '';
        return;
      }
    }

    this.patientConnecteId = '';
    this.patientConnecte = null;
  }


  private normaliserRole(role: any): string {

    if (Array.isArray(role)) role = role[0];

    return String(role || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  }


  // =========================================================
  // RÔLES
  // =========================================================

  estPatient(): boolean { return this.userRole === Role.PATIENT; }
  estSecretaire(): boolean { return this.userRole === Role.SECRETAIRE; }
  estMedecin(): boolean { return this.userRole === Role.MEDECIN; }
  estAdministrateur(): boolean { return this.userRole === Role.ADMIN; }
  estResponsable(): boolean { return this.userRole === Role.RESPONSABLE_CABINET; }

  peutPrendreRdv(): boolean {
    return (
      this.estPatient() ||
      this.estSecretaire() ||
      this.estAdministrateur() ||
      this.estResponsable()
    );
  }

  peutGererRdv(): boolean {
    return (
      this.estMedecin() ||
      this.estSecretaire() ||
      this.estAdministrateur() ||
      this.estResponsable()
    );
  }


  // =========================================================
  // CHARGER PATIENTS
  // =========================================================

  chargerTousLesPatients(): void {

    this.patientService.getPatients().subscribe({

      next: (response: any) => {
        const liste = this.extractData(response);
        this.patients = liste;
        this.patientsCache.clear();

        this.patients.forEach((patient: any) => {
          const id = patient?._id || patient?.id || '';
          if (id) this.patientsCache.set(String(id), patient);
        });

        if (this.estPatient()) this.trouverPatientConnecte();

        this.mettreAJourPatientsRdv();
      },

      error: (error: HttpErrorResponse) => {
        console.error('❌ ERREUR PATIENTS :', error);
        this.patients = [];
        this.patientsCache.clear();
      }
    });
  }


  // =========================================================
  // CHARGER MÉDECINS
  // =========================================================

 chargerMedecins(): void {
  this.medecinService.getMedecins().subscribe({
    next: (response: any) => {
      // ✅ Normalisation : accepte "horairesRecurrants" (a) ou "horairesRecurrents" (e)
      const liste = this.extractData(response).map((m: any) => ({
        ...m,
        horairesRecurrents: m?.horairesRecurrents || m?.horairesRecurrants || null
      }));

      this.tousLesMedecins = [...liste];
      this.medecins = [...liste];

      console.log('📥 médecins reçus :', liste.length);
      console.table(liste.map((m: any) => ({
        id: m._id,
        nom: `${m.prenom} ${m.nom}`,
        aHorairesRecurrents: !!m.horairesRecurrents
      })));

      if (this.estMedecin()) {
        this.trouverMedecinConnecte();
        if (this.medecinConnecteId) {
          this.mode = 'medecin';
          this.chargerBlocagesJour().then(() => {
            this.chargerDonneesMedecin();
          });
        }
      }

      if (this.specialite) this.filtrerMedecins();
    },
    error: (error: HttpErrorResponse) => {
      console.error('❌ ERREUR MÉDECINS :', error);
      this.tousLesMedecins = [];
      this.medecins = [];
    }
  });
}

  private trouverPatient(patientId: string): any | null {

    if (!patientId) return null;

    const patient = this.patientsCache.get(String(patientId));
    if (patient) return patient;

    return this.patients.find(
      (p: any) => String(p?._id || p?.id || '') === String(patientId)
    ) || null;
  }


  private mettreAJourPatientsRdv(): void {

    const tousLesRdv = [
      ...this.rendezVous,
      ...this.rendezVousAVenir,
      ...this.rendezVousHistorique
    ];

    tousLesRdv.forEach((rdv: any) => {
      if (rdv?.patient && typeof rdv.patient === 'object') return;

      const patientId =
        typeof rdv?.patient === 'string'
          ? rdv.patient
          : rdv?.patient?._id || rdv?.patientId || '';

      const patient = this.trouverPatient(patientId);
      if (patient) rdv.patient = patient;
    });
  }


  getNomPatient(rdv: any): string {

    if (!rdv) return 'Patient';

    if (rdv.patient && typeof rdv.patient === 'object') {
      return this.construireNomPatient(rdv.patient);
    }

    const patientId =
      typeof rdv.patient === 'string'
        ? rdv.patient
        : rdv.patient?._id || rdv.patientId || '';

    const patient = this.trouverPatient(patientId);
    if (patient) return this.construireNomPatient(patient);

    return 'Patient';
  }


  private construireNomPatient(patient: any): string {

    const prenom = patient?.prenom || patient?.firstName || '';
    const nom = patient?.nom || patient?.lastName || '';
    const resultat = `${prenom} ${nom}`.trim();

    return resultat || patient?.name || 'Patient';
  }


  getInitialesPatient(rdv: any): string {

    const nom = this.getNomPatient(rdv);
    if (!nom || nom === 'Patient') return 'P';

    const morceaux = nom.trim().split(/\s+/);

    if (morceaux.length >= 2) {
      return (morceaux[0][0] + morceaux[1][0]).toUpperCase();
    }

    return nom[0].toUpperCase();
  }


  changerSpecialite(): void {

    this.medecinId = '';
    this.heureSelectionnee = '';
    this.creneauxCabinetFormulaire = [];
    this.groupesCreneauxCabinetFormulaire = [];
    this.filtrerMedecins();
  }


  private filtrerMedecins(): void {

    const recherche = this.normaliserTexte(this.specialite);

    if (!recherche) {
      this.medecins = [...this.tousLesMedecins];
      return;
    }

    this.medecins = this.tousLesMedecins.filter((medecin: any) => {

      let specialiteMedecin = '';

      if (typeof medecin?.specialite === 'string') {
        specialiteMedecin = medecin.specialite;
      } else if (medecin?.specialite && typeof medecin.specialite === 'object') {
        specialiteMedecin = medecin.specialite.nom || medecin.specialite.name || '';
      }

      return this.normaliserTexte(specialiteMedecin) === recherche;
    });
  }


  getNomMedecinSelectionne(): string {

    const medecin = this.medecins.find(
      (m: any) => String(m?._id) === String(this.medecinId)
    );

    if (!medecin) return '-';

    return `Dr ${medecin.prenom || ''} ${medecin.nom || ''}`.trim();
  }


  private normaliserTexte(value: any): string {

    return String(value || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }


  getStatutClass(statut: string): string {

    const valeur = this.normaliserTexte(statut);

    const classes: { [key: string]: string } = {
      'confirme': 'confirme',
      'en_attente': 'nouveau',
      'brouillon': 'nouveau',
      'annule': 'annule',
      'effectue': 'effectue'
    };

    return classes[valeur] || '';
  }


  getNomReservePar(rdv: any): string {

    if (!rdv) return '';

    const nom = rdv.reserveParNom || '';
    const prenom = rdv.reserveParPrenom || '';

    return `${prenom} ${nom}`.trim();
  }


  aUneReservationTracee(rdv: any): boolean {
    return !!(rdv?.reserveParNom || rdv?.reserveParPrenom);
  }


  // =========================================================
  // FORMULAIRE RDV
  // =========================================================

  ouvrirPriseRdv(): void {

    if (!this.isConnected) {
      alert('Vous devez être connecté.');
      return;
    }

    if (!this.peutPrendreRdv()) {
      alert('Votre rôle ne permet pas de prendre un rendez-vous.');
      return;
    }

    if (this.estPatient()) {
      this.trouverPatientConnecte();
      if (!this.patientConnecteId) {
        alert('Votre profil patient est introuvable.');
        return;
      }
    }

    this.showRdvForm = true;

    this.patientSelectionneId =
      this.estPatient() ? this.patientConnecteId : this.patientSelectionneId;

    this.chargerMedecins();
  }


  confirmerRdv(): void {

    if (!this.isConnected) {
      alert('Vous devez être connecté.');
      return;
    }

    if (this.rendezVousEnReportPatient) {
      this.enregistrerReportRendezVousPatient();
      return;
    }

    let patientId = '';

    if (this.estPatient()) {
      this.trouverPatientConnecte();
      patientId = this.patientConnecteId;
    } else {
      patientId = this.patientSelectionneId;
    }

    if (!patientId) { alert('Veuillez sélectionner un patient.'); return; }
    if (!this.dateSelectionnee) { alert('Veuillez sélectionner une date.'); return; }
    if (!this.heureSelectionnee) { alert('Veuillez sélectionner une heure.'); return; }
    if (!this.specialite) { alert('Veuillez sélectionner une spécialité.'); return; }
    if (!this.medecinId) { alert('Veuillez sélectionner un médecin.'); return; }

    const erreurHoraire = this.erreurHoraireFormulaire(
      this.dateSelectionnee,
      this.heureSelectionnee,
      this.dureeCreneauFormulaire
    );
    if (erreurHoraire) {
      alert(erreurHoraire);
      return;
    }

    // ✅ VÉRIFICATION DU MOTIF (obligatoire)
    if (!this.motif) {
      alert('Veuillez sélectionner un motif de consultation.');
      return;
    }

    const patient = this.trouverPatient(patientId);

    const data = {
      patient: patientId,
      medecin: this.medecinId,
      specialite: this.specialite,
      date: this.dateSelectionnee,
      heure: this.normaliserHeure(this.heureSelectionnee),

      // ✅ MOTIF (enum)
      motif: this.motif,

      // ✅ DÉTAILS DU MOTIF (texte libre)
      motifDetails: this.motifDetails || '',

      reservePar: this.userId,
      reserveParNom: this.userNom || patient?.nom || '',
      reserveParPrenom: this.userPrenom || patient?.prenom || '',
      statut: StatutRendezVous.EN_ATTENTE
    };

    this.rendezVousService.create(data).subscribe({

      next: () => {
        this.showRdvForm = false;
        this.patientSelectionneId = '';
        this.specialite = '';
        this.medecinId = '';
        this.motif = '';
        this.motifDetails = '';
        this.heureSelectionnee = '';
        this.creneauxCabinetFormulaire = [];
        this.groupesCreneauxCabinetFormulaire = [];

        this.genererSemaine();
        this.determinerModeEtChargerDonnees();

        alert('Rendez-vous créé avec succès. En attente de confirmation.');
      },

      error: (error: HttpErrorResponse) => {
        console.error('❌ ERREUR CRÉATION RDV :', error);
        alert(error.error?.message || 'Erreur lors de la création du rendez-vous.');
      }
    });
  }


  
confirmerStatut(id: string): void {

  if (!this.peutGererRdv() || !id) {
    return;
  }

  this.rendezVousService
    .updateStatut(id, StatutRendezVous.CONFIRME)
    .subscribe({

      next: () => {

        // Recharger les rendez-vous du secrétaire
        if (this.mode === 'secretaire') {
          this.chargerRendezVousTousMedecins();
        } else {
          this.determinerModeEtChargerDonnees();
        }

        if (this.rendezVousSelectionneSecretaire?._id === id) {
          this.fermerDetailsRendezVousSecretaire();
        }

        alert('Rendez-vous confirmé avec succès.');
      },

      error: (error: HttpErrorResponse) => {

        console.error(
          'ERREUR CONFIRMATION RDV :',
          error
        );

        alert(
          error.error?.message ||
          'Erreur lors de la confirmation du rendez-vous.'
        );
      }
    });
}


annulerRdv(id: string): void {

  if ((!this.estPatient() && !this.peutGererRdv()) || !id) {
    return;
  }

  if (!confirm('Voulez-vous vraiment annuler ce rendez-vous ?')) {
    return;
  }

  const annulation = this.estPatient()
    ? this.rendezVousService.cancel(id)
    : this.rendezVousService.updateStatut(id, StatutRendezVous.ANNULE);

  annulation
    .subscribe({

      next: () => {

        // Recharger les rendez-vous du secrétaire
        if (this.mode === 'secretaire') {
          this.chargerRendezVousTousMedecins();
        } else {
          this.determinerModeEtChargerDonnees();
        }

        if (this.rendezVousSelectionneSecretaire?._id === id) {
          this.fermerDetailsRendezVousSecretaire();
        }

        alert('Rendez-vous annulé avec succès.');
      },

      error: (error: HttpErrorResponse) => {

        console.error(
          'ERREUR ANNULATION RDV :',
          error
        );

        alert(
          error.error?.message ||
          'Erreur lors de l’annulation du rendez-vous.'
        );
      }
    });
}


  supprimerRdv(id: string): void {

    if (!this.peutGererRdv() || !id) return;
    if (!confirm('Voulez-vous supprimer ce rendez-vous ?')) return;

    this.rendezVousService.delete(id).subscribe({
      next: () => {
        this.determinerModeEtChargerDonnees();
        alert('Rendez-vous supprimé.');
      },
      error: (error: HttpErrorResponse) => {
        console.error('❌ ERREUR SUPPRESSION :', error);
        alert('Erreur lors de la suppression.');
      }
    });
  }


  getNomPatientSelectionne(): string {

    if (this.estPatient()) {
      if (this.patientConnecte) {
        return this.construireNomPatient(this.patientConnecte);
      }
      return this.userNomComplet || 'Patient';
    }

    const patient = this.trouverPatient(this.patientSelectionneId);
    if (!patient) return 'Aucun patient sélectionné';

    return this.construireNomPatient(patient);
  }


  estPatientSelectionne(patient: any): boolean {

    if (!patient || !this.patientSelectionneId) return false;

    const patientId = patient._id || patient.id || '';
    return String(patientId) === String(this.patientSelectionneId);
  }


  getNomUtilisateurConnecte(): string {
    return this.userNomComplet || 'Utilisateur';
  }


  // =========================================================
  // JOURS FÉRIÉS
  // =========================================================

  chargerJoursFeries(): void {

    const annee = new Date().getFullYear().toString();
    const anneeSuivante = (new Date().getFullYear() + 1).toString();

    const actuels = this.joursFeriesService.getJoursFeriesAvecNoms(annee);
    const suivants = this.joursFeriesService.getJoursFeriesAvecNoms(anneeSuivante);

    this.joursFeries = [...actuels, ...suivants];
  }


  changerMode(mode: 'medecin' | 'patient' | 'secretaire'): void {

    this.mode = mode;

    if (mode === 'patient') {
      this.chargerDonneesPatient();
    } else if (mode === 'secretaire') {
      this.chargerDonneesSecretaire();
    } else {
      this.chargerDonneesMedecin();
    }
  }


  // =========================================================
  // NORMALISER VALEUR CONSULTATION
  // =========================================================

  normaliserValeurConsultation(valeur: any): string {

    if (Array.isArray(valeur)) {
      return valeur
        .map((item: any) =>
          typeof item === 'string'
            ? item
            : item?.nom || item?.libelle || item?.name || ''
        )
        .filter((item: string) => item.trim())
        .join(', ');
    }

    return String(valeur || '');
  }


  private trouverMedecinConsultation(consultation: any): any {

    if (consultation?.medecin && typeof consultation.medecin === 'object') {
      return consultation.medecin;
    }

    const medecinId = consultation?.medecin || consultation?.medecinId || '';

    return this.medecins.find(
      (medecin: any) =>
        String(medecin?._id || medecin?.id || '') === String(medecinId)
    ) || this.medecinConnecte || null;
  }


  // =========================================================
  // AFFICHER COMPTE RENDU
  // =========================================================

  private idDe(valeur: any): string {
  if (!valeur) return '';
  if (typeof valeur === 'object') return String(valeur._id || valeur.id || '');
  return String(valeur);
}

afficherCompteRenduRendezVous(rendezVous: any): void {
  if (!rendezVous) return;

  const patientId = this.idDe(rendezVous.patient) || this.patientConnecteId;
  if (!patientId) {
    this.afficherCompteRendu(rendezVous);
    return;
  }

  this.consultationService.findByPatient(patientId).subscribe({
    next: (response: any) => {
      const consultations = this.extractData(response);
      console.log('CONSULTATIONS PATIENT :', consultations, 'RDV :', rendezVous);
 console.table(consultations.map((c: any) => ({
  _id: c._id,
  date: c.date,
  rendezVous: JSON.stringify(c.rendezVous),
  rdv: JSON.stringify(c.rdv),
  rdvId: JSON.stringify(c.rdvId),
  rendezVousId: JSON.stringify(c.rendezVousId),
  medecin: JSON.stringify(c.medecin)?.slice(0, 60),
  diagnostic: c.diagnostic,
  traitement: c.traitement,
  compteRendu: c.compteRendu,
  ordonnance: JSON.stringify(c.ordonnance)?.slice(0, 60),
})));
console.log('RDV id :', rendezVous._id, '| date :', rendezVous.date, '| medecin :', this.getMedecinIdRdv(rendezVous));
      const rdvId = this.idDe(rendezVous._id || rendezVous.id);
      const medecinId = this.getMedecinIdRdv(rendezVous);
      const date = this.getDateRendezVous(rendezVous);

      // 1. Lien direct, quel que soit le nom du champ
      let consultation = consultations.find((c: any) => {
        const liens = [c?.rendezVous, c?.rendezVousId, c?.rdv, c?.rdvId];
        return !!rdvId && liens.some((l) => this.idDe(l) === rdvId);
      });

      // 2. Même jour + même médecin (date locale pour éviter le décalage UTC)
      if (!consultation) {
        consultation = consultations.find((c: any) => {
          const dc = new Date(c?.date);
          const dateLocale = isNaN(dc.getTime())
            ? this.normaliserDate(c?.date)
            : this.formatDate(dc);
          return dateLocale === date && this.getMedecinIdRdv(c) === medecinId;
        });
      }

      // 3. Dernier recours : une seule consultation ce jour-là
      if (!consultation) {
        const memeJour = consultations.filter(
          (c: any) => this.normaliserDate(c?.date) === date
        );
        if (memeJour.length === 1) consultation = memeJour[0];
      }

      this.afficherCompteRendu(
        consultation ? { ...rendezVous, ...consultation } : rendezVous
      );
    },
    error: (error: HttpErrorResponse) => {
      console.error('Erreur chargement consultation :', error);
      this.afficherCompteRendu(rendezVous);
    }
  });
}
  afficherCompteRendu(consultation: any): void {

    if (!consultation) return;

    const source =
      consultation.consultation &&
      typeof consultation.consultation === 'object'
        ? { ...consultation, ...consultation.consultation }
        : consultation;

    const medecin = this.trouverMedecinConsultation(source);

    this.consultationSelectionnee = {
      ...source,
      medecin,
      date: this.normaliserDate(source.date),
      heure: this.extraireHeureConsultation(source),
      diagnostic: this.normaliserValeurConsultation(source.diagnostic),
      traitement: this.normaliserValeurConsultation(source.traitement),
      compteRendu: source.compteRendu || '',
      observations:
        source.observations ||
        source.observation ||
        source.observationsCliniques ||
        source.compteRendu ||
        '',

      motif:
        source.motif ||
        source.motifConsultation ||
        source.type ||
        '',

      motifDetails: source.motifDetails || '',

      examens: Array.isArray(source.examens) ? source.examens : [],
      ordonnance: source.ordonnance || null
    };

    this.showConsultationDetailsModal = true;

    setTimeout(() => {
      const contenu = document.querySelector('.compte-rendu-contenu') as HTMLElement | null;
      if (contenu) contenu.scrollTop = 0;
    });

    this.chargerExamensEtOrdonnance(this.consultationSelectionnee);
  }


  // =========================================================
  // DÉMARRER CONSULTATION
  // =========================================================

  demarrerConsultation(rdv: any): void {

    if (!rdv || !rdv._id) {
      alert('Rendez-vous invalide.');
      return;
    }

    const statut = this.normaliserTexte(rdv.statut);

    // ✅ Autoriser confirme, en_attente, nouveau
    if (
      statut !== 'confirme' &&
      statut !== 'en_attente' &&
      statut !== 'nouveau'
    ) {
      alert('Ce rendez-vous ne peut pas être démarré.');
      return;
    }

    const patientId =
      typeof rdv.patient === 'object'
        ? (rdv.patient?._id || rdv.patient?.id || '')
        : (rdv.patient || rdv.patientId || '');

    const patientNom =
      typeof rdv.patient === 'object' ? (rdv.patient?.nom || '') : '';

    const patientPrenom =
      typeof rdv.patient === 'object' ? (rdv.patient?.prenom || '') : '';

    const medecinId = this.getMedecinIdRdv(rdv);

    this.router.navigate(['/dashboard/consultation'], {
      queryParams: {
        patientId: patientId,
        patientNom: patientNom,
        patientPrenom: patientPrenom,
        medecinId: medecinId,
        rdvId: rdv._id,
        motif: rdv.motif || '',
        motifDetails: rdv.motifDetails || ''
      }
    });
  }


  // =========================================================
  // ACTIONS ANNEXES
  // =========================================================

  reporterRendezVous(rdv: any): void {
    if (!this.estPatient() || !rdv?._id) {
      alert('Impossible de reporter ce rendez-vous.');
      return;
    }

    const medecinId = this.getMedecinIdRdv(rdv);
    if (!medecinId) {
      alert('Le médecin de ce rendez-vous est introuvable.');
      return;
    }

    this.rendezVousEnReportPatient = rdv;
    this.dateSelectionnee = this.getDateRendezVous(rdv);
    this.medecinId = medecinId;
    this.specialite = typeof rdv.specialite === 'string'
      ? rdv.specialite
      : rdv.specialite?.nom || rdv.specialite?.name || '';
    this.motif = rdv.motif || '';
    this.motifDetails = rdv.motifDetails || '';
    this.heureSelectionnee = '';
    this.patientSelectionneId = this.patientConnecteId;
    this.showRdvForm = true;
    this.chargerRdvMedecinFormulaire();
  }

  bloquerDate(): void {
    this.ouvrirBlocageForm();
  }

  modifierHoraires(): void {
    alert('Fonctionnalité de modification des horaires à implémenter.');
  }

  // =========================================================
  // GETTERS
  // =========================================================

  get rendezVousAVenirCount(): number {
    return this.rendezVousAVenir.length;
  }

  get rendezVousHistoriqueCount(): number {
    return this.rendezVousHistorique.length;
  }


  // =========================================================
  // MODIFICATION CONSULTATION
  // =========================================================

  ouvrirModificationConsultation(consultation: any): void {

    if (!consultation) return;

    this.showConsultationDetailsModal = false;

    this.consultationEnModification = {
      ...consultation,
      diagnostic: consultation.diagnostic || '',
      traitement: consultation.traitement || '',
      compteRendu: consultation.compteRendu || '',
      examens: Array.isArray(consultation.examens)
        ? [...consultation.examens]
        : [],
      ordonnance: consultation.ordonnance
        ? {
            ...consultation.ordonnance,
            medicaments: Array.isArray(consultation.ordonnance.medicaments)
              ? [...consultation.ordonnance.medicaments]
              : []
          }
        : { medicaments: [] }
    };

    this.chargerExamensEtOrdonnance(
      this.consultationEnModification,
      true,
      () => {
        this.showModifierConsultationModal = true;
      }
    );
  }


  private chargerExamensEtOrdonnance(
    consultation: any,
    pourModification: boolean = false,
    onComplete?: () => void
  ): void {

    const consultationId = consultation?._id || consultation?.id;

    if (!consultationId) {
      onComplete?.();
      return;
    }

    forkJoin({
      examens: this.examenService
        .findByConsultation(consultationId)
        .pipe(catchError((error: HttpErrorResponse) => {
          console.error('❌ ERREUR CHARGEMENT EXAMENS :', error);
          return of([]);
        })),
      prescriptions: this.prescriptionService
        .findByConsultation(consultationId)
        .pipe(catchError((error: HttpErrorResponse) => {
          console.error('❌ ERREUR CHARGEMENT ORDONNANCE :', error);
          return of([]);
        }))
    }).subscribe(({ examens, prescriptions }) => {

      const listeExamens = this.extractData(examens);
      const listePrescriptions = this.extractData(prescriptions);
      const derniere = listePrescriptions[0] || null;

      consultation.examens = listeExamens;
      consultation.ordonnance = derniere;

      if (pourModification && this.consultationEnModification) {
        this.consultationEnModification.examens = [...listeExamens];
        this.consultationEnModification.ordonnance = derniere
          ? {
              ...derniere,
              medicaments: Array.isArray(derniere.medicaments)
                ? [...derniere.medicaments]
                : []
            }
          : { medicaments: [] };
      }

      onComplete?.();
    });
  }


  ajouterExamenConsultation(): void {

    const examen = this.nouvelExamen.trim();
    if (!examen) return;

    if (!Array.isArray(this.consultationEnModification.examens)) {
      this.consultationEnModification.examens = [];
    }

    this.consultationEnModification.examens.push({ nom: examen });
    this.nouvelExamen = '';
  }


  supprimerExamenConsultation(index: number): void {
    this.consultationEnModification?.examens?.splice(index, 1);
  }


  supprimerMedicamentConsultation(index: number): void {
    this.consultationEnModification?.ordonnance?.medicaments?.splice(index, 1);
  }


  ajouterMedicamentConsultation(): void {

    const nom = this.nouveauMedicament.trim();
    if (!nom) return;

    if (!this.consultationEnModification.ordonnance) {
      this.consultationEnModification.ordonnance = { medicaments: [] };
    }

    if (!Array.isArray(this.consultationEnModification.ordonnance.medicaments)) {
      this.consultationEnModification.ordonnance.medicaments = [];
    }

    this.consultationEnModification.ordonnance.medicaments.push({
      nom,
      posologie: this.nouvellePosologie.trim(),
      duree: this.nouvelleDuree.trim(),
      quantite: this.nouvelleQuantite.trim()
    });

    this.nouveauMedicament = '';
    this.nouvellePosologie = '';
    this.nouvelleDuree = '';
    this.nouvelleQuantite = '';
  }


  fermerModificationConsultation(): void {

    this.showModifierConsultationModal = false;
    this.consultationEnModification = null;
    this.nouvelExamen = '';
    this.nouveauMedicament = '';
    this.nouvellePosologie = '';
    this.nouvelleDuree = '';
    this.nouvelleQuantite = '';
  }


  enregistrerModificationConsultation(): void {

    if (!this.consultationEnModification?._id) {
      alert('Aucune consultation sélectionnée.');
      return;
    }

    const payload = {
      diagnostic: this.consultationEnModification.diagnostic,
      traitement: this.consultationEnModification.traitement,
      compteRendu: this.consultationEnModification.compteRendu,
      examens: this.consultationEnModification.examens,
      ordonnance: this.consultationEnModification.ordonnance
    };

    this.isSavingConsultation = true;

    this.consultationService
      .update(this.consultationEnModification._id, payload)
      .subscribe({

        next: (result: any) => {

          this.isSavingConsultation = false;

          const index = this.consultationsCloturees.findIndex(
            (c: any) => c._id === result._id
          );

          if (index !== -1) {
            this.consultationsCloturees[index] = {
              ...this.consultationsCloturees[index],
              ...result
            };
          }

          alert('Consultation modifiée avec succès.');
          this.fermerModificationConsultation();
        },

        error: (error: HttpErrorResponse) => {
          this.isSavingConsultation = false;
          console.error('❌ ERREUR MODIFICATION CONSULTATION :', error);
          alert(
            error.error?.message ||
            'Erreur lors de la modification de la consultation.'
          );
        }
      });
  }


  // =========================================================
  // TÉLÉCHARGER LE COMPTE-RENDU
  // =========================================================

  telechargerCompteRendu(): void {

    if (!this.consultationSelectionnee) return;

    const consultation = this.consultationSelectionnee;
    const nomPatient = this.getNomPatient(consultation);

    const nomMedecin = consultation.medecin?.prenom || this.medecinConnecte?.prenom || '';
    const prenomMedecin = consultation.medecin?.nom || this.medecinConnecte?.nom || '';
    const specialite =
      consultation.medecin?.specialite ||
      consultation.specialite ||
      this.medecinConnecte?.specialite ||
      'Médecine générale';

    const date = this.formatDatePatient(consultation.date, 'd MMMM yyyy');
    const heure = consultation.heure || 'Non précisée';

    const motif = consultation.motif || 'Non renseigné';
    const motifDetails = consultation.motifDetails || '';

    const observations =
      consultation.observations ||
      consultation.observation ||
      consultation.compteRendu ||
      '';

    const diagnostic = consultation.diagnostic || '';
    const traitement = consultation.traitement || '';
    const compteRendu = consultation.compteRendu || '';

    let prescription = '';

    if (consultation.ordonnance?.medicaments?.length) {
      prescription = consultation.ordonnance.medicaments
        .map((medicament: any) => {
          let ligne = `${medicament.nom || ''}`;
          if (medicament.posologie) ligne += ` — ${medicament.posologie}`;
          if (medicament.duree) ligne += ` pendant ${medicament.duree}`;
          if (medicament.quantite) ligne += ` — Quantité : ${medicament.quantite}`;
          return ligne;
        })
        .join('\n');
    }

    let examens = '';

    if (consultation.examens?.length) {
      examens = consultation.examens
        .map((examen: any) => this.getExamenLabel(examen))
        .join('\n');
    }

    const contenu = `

COMPTE-RENDU MÉDICAL
====================

MÉDECIN
Dr ${nomMedecin} ${prenomMedecin}
${specialite}

DATE
${date}

HEURE
${heure}

MOTIF DE CONSULTATION
${motif}
${motifDetails ? '\nDétails : ' + motifDetails : ''}

OBSERVATIONS
${observations || 'Non renseignées.'}

DIAGNOSTIC
${diagnostic || 'Non renseigné.'}

TRAITEMENT
${traitement || 'Non renseigné.'}

PRESCRIPTION
${prescription || 'Aucune prescription.'}

EXAMENS DEMANDÉS
${examens || 'Aucun examen demandé.'}

COMPTE-RENDU
${compteRendu || 'Aucun compte-rendu renseigné.'}

----------------------------------------
Document généré depuis ClinicHub
----------------------------------------
`;

    const blob = new Blob([contenu], { type: 'text/plain;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const lien = document.createElement('a');

    lien.href = url;
    lien.download = `compte-rendu-${nomPatient.replace(/\s+/g, '-')}.txt`;

    document.body.appendChild(lien);
    lien.click();
    document.body.removeChild(lien);
    window.URL.revokeObjectURL(url);
  }


  // =========================================================
  // PARTAGER LE COMPTE-RENDU
  // =========================================================

  async partagerCompteRendu(): Promise<void> {

    if (!this.consultationSelectionnee) return;

    const consultation = this.consultationSelectionnee;
    const nomPatient = this.getNomPatient(consultation);
    const date = this.formatDatePatient(consultation.date, 'd MMMM yyyy');
    const heure = consultation.heure || 'Non précisée';

    const motif = consultation.motif || 'Non renseigné';
    const motifDetails = consultation.motifDetails || '';

    const diagnostic = consultation.diagnostic || 'Non renseigné';
    const traitement = consultation.traitement || 'Non renseigné';
    const compteRendu = consultation.compteRendu || 'Non renseigné';

    const texte = `
COMPTE-RENDU MÉDICAL

Patient : ${nomPatient}

Date : ${date}
Heure : ${heure}

Motif :
${motif}
${motifDetails ? 'Détails : ' + motifDetails : ''}

Diagnostic :
${diagnostic}

Traitement :
${traitement}

Compte-rendu :
${compteRendu}
`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Compte-rendu médical',
          text: texte
        });
        return;
      } catch (error) {
        console.log('Partage annulé ou indisponible.', error);
      }
    }

    try {
      await navigator.clipboard.writeText(texte);
      alert('Le compte-rendu a été copié dans le presse-papiers.');
    } catch (error) {
      console.error('Impossible de partager le compte-rendu :', error);
      alert('Le partage du compte-rendu n’est pas disponible sur ce navigateur.');
    }
  }


  // =========================================================
  // HELPERS VUES SEMAINE / MOIS
  // =========================================================

  estProchainRdv(rdv: any): boolean {
    const statut = this.normaliserTexte(rdv?.statut);
    return statut === 'confirme';
  }
}