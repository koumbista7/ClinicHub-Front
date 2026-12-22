// src/app/consultation/consultation.ts

import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectorRef
} from '@angular/core';

import {
  CommonModule
} from '@angular/common';

import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';

import { ConsultationService } from '../services/consultation.service';
import { AuthService } from '../services/auth.service';
import { MedecinService } from '../services/medecin.service';
import { PatientService } from '../services/patient.service';
import { ExamenService } from '../services/examen.service';
import { PrescriptionService } from '../services/prescription.service';
import { AlertService } from '../services/alert.service';
import { RendezVousService } from '../services/rendez-vous.service';

import { StatutConsultation } from '../models/consultation.enum';
import {
  PrioriteExamen,
  StatutExamen,
  TypeExamen
} from '../models/examen.enum';
import { Role } from '../models/role.enums';

import { Subscription } from 'rxjs';


@Component({
  selector: 'app-consultation',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './consultation.html',
  styleUrls: ['./consultation.css']
})
export class Consultation implements OnInit, OnDestroy {

  // =====================================================
  // MODE
  // =====================================================

  mode: 'historique' | 'nouvelle' = 'historique';


  // =====================================================
  // PATIENT
  // =====================================================

  patient: any = null;
  patientId = '';


  // =====================================================
  // MEDECIN
  // =====================================================

  medecin: any = null;
  medecinId = '';
  medecinUserId = '';


  // =====================================================
  // CONSULTATION
  // =====================================================

  consultationId = '';


  // =====================================================
  // DATE
  // =====================================================

  date = this.formatDate(new Date());


  // =====================================================
  // FORMULAIRE CONSULTATION
  // =====================================================

  motif = '';
  temperature = '';
  tension = '';
  frequenceCardiaque = '';
  poids = '';
  compteRendu = '';


  // =====================================================
  // LISTES MEDICALES
  // =====================================================

  antecedents: string[] = [];

  allergies: {
    nom: string;
    gravite: 'Légère' | 'Modérée' | 'Sévère';
  }[] = [];

  diagnostics: string[] = [];
  traitements: string[] = [];


  // =====================================================
  // RENDEZ-VOUS
  // =====================================================

  rendezVous: any[] = [];
  rdvId = '';


  // =====================================================
  // HISTORIQUE CONSULTATIONS
  // =====================================================

  consultations: any[] = [];


  // =====================================================
  // FILTRES LISTE CONSULTATIONS
  // =====================================================

  rechercheConsultation = '';

  filtreStatutConsultation:
    '' | 'BROUILLON' | 'CLOTUREE' | 'A_VENIR' = '';

  filtreCetteSemaine = false;

  currentPageConsultation = 1;

  readonly pageSizeConsultation = 5;


  // =====================================================
  // EXAMENS
  // =====================================================

  examens: any[] = [];


  // =====================================================
  // PRESCRIPTIONS
  // =====================================================

  medicaments: any[] = [];
  anciennesOrdonnances: any[] = [];
  prescriptionId = '';
  ordonnanceEnregistree = false;
  statut = 'BROUILLON';
  notePharmacien = '';


  // =====================================================
  // FORMULAIRE ACTIF
  // =====================================================

  formulaireActif:
    'prescription' | 'examen' | 'compteRendu' | null = null;


  // =====================================================
  // FORMULAIRE EXAMEN
  // =====================================================

  examen = {
    type: TypeExamen.LABORATOIRE,
    examen: '',
    priorite: PrioriteExamen.NORMALE,
    laboratoire: '',
    contexteClinique: ''
  };

  examenEnregistre = false;
  showPrescriptionForm = false;


  // =====================================================
  // ENUMS ACCESSIBLES HTML
  // =====================================================

  StatutConsultation = StatutConsultation;
  TypeExamen = TypeExamen;
  PrioriteExamen = PrioriteExamen;
  StatutExamen = StatutExamen;


  // =====================================================
  // CONTROLES AFFICHAGE
  // =====================================================

  afficherAjoutAntecedent = false;
  afficherAjoutAllergie = false;
  afficherAjoutDiagnostic = false;
  afficherAjoutTraitement = false;


  // =====================================================
  // CHAMPS TEMPORAIRES
  // =====================================================

  nouvelAntecedent = '';
  nouvelleAllergie = '';

  nouvelleAllergieGravite:
    'Légère' | 'Modérée' | 'Sévère' = 'Légère';

  nouveauDiagnostic = '';
  nouveauTraitement = '';


  // =====================================================
  // ETAT
  // =====================================================

  chargement = false;
  enregistrement = false;


  // =====================================================
  // SUBSCRIPTIONS
  // =====================================================

  private routeSubscription: Subscription | null = null;


  // =====================================================
  // CONSTRUCTEUR
  // =====================================================

  constructor(
    private consultationService: ConsultationService,
    private authService: AuthService,
    private medecinService: MedecinService,
    private patientService: PatientService,
    private router: Router,
    private route: ActivatedRoute,
    private examenService: ExamenService,
    private prescriptionService: PrescriptionService,
    private alertService: AlertService,
    private cdr: ChangeDetectorRef,
    private rendezVousService: RendezVousService
  ) {}


  // =====================================================
  // INITIALISATION
  // =====================================================

  ngOnInit(): void {

    this.routeSubscription = this.route.queryParams.subscribe(
      (params) => {

        const patientIdParam = params['patientId'];
        const patientNomParam = params['patientNom'];
        const patientPrenomParam = params['patientPrenom'];
        const medecinIdParam = params['medecinId'];
        const motifParam = params['motif'];
        const rdvIdParam = params['rdvId'];


        // =================================================
        // ARRIVÉE DEPUIS LE PLANNING (patientId + medecinId)
        // =================================================

        if (patientIdParam && medecinIdParam) {

          this.patientId = patientIdParam;
          this.medecinId = medecinIdParam;
          this.rdvId = rdvIdParam || '';

          this.patient = {
            nom: patientNomParam || '',
            prenom: patientPrenomParam || ''
          };

          if (motifParam) {
            this.motif = motifParam;
          }

          // ✅ Initialiser la consultation AVANT de charger le patient
          //    (nouvelleConsultation ne touche plus aux allergies/antécédents)
          this.nouvelleConsultation(motifParam || '');

          // ✅ Charger le patient complet (allergies, antécédents, etc.)
          this.chargerPatientComplet(patientIdParam);

          this.chargerConsultations();

          this.cdr.detectChanges();
          return;
        }


        // =================================================
        // ARRIVÉE DIRECTE → TOUTES LES CONSULTATIONS DU MÉDECIN
        // =================================================

        this.initialiserVueMedecin();
      }
    );
  }


  // =====================================================
  // ✅ CHARGER LE PATIENT COMPLET (avec allergies, antécédents)
  // =====================================================

  private chargerPatientComplet(patientId: string): void {

    if (!patientId) return;

    // On essaie plusieurs méthodes possibles selon le service
    const requete = (this.patientService as any).getPatientById
      ? (this.patientService as any).getPatientById(patientId)
      : (this.patientService as any).findOne
        ? (this.patientService as any).findOne(patientId)
        : (this.patientService as any).getById
          ? (this.patientService as any).getById(patientId)
          : null;

    if (!requete) {
      console.warn(
        '⚠️ Aucune méthode getPatientById/findOne/getById dans PatientService'
      );
      return;
    }

    requete.subscribe({

      next: (patient: any) => {

        if (!patient) {
          console.warn('⚠️ Patient introuvable :', patientId);
          return;
        }

        console.log('✅ PATIENT COMPLET CHARGÉ :', patient);

        // Fusionner avec les infos déjà présentes
        this.patient = {
          ...this.patient,
          ...patient
        };

        // =================================================
        // ✅ ANTÉCÉDENTS
        // =================================================

        if (Array.isArray(patient.antecedents)) {

          this.antecedents = patient.antecedents
            .map((a: any) => {
              if (typeof a === 'string') return a.trim();
              return String(a?.nom || a?.libelle || a || '').trim();
            })
            .filter((a: string) => a !== '');

        } else if (
          typeof patient.antecedents === 'string' &&
          patient.antecedents.trim() !== ''
        ) {

          this.antecedents = patient.antecedents
            .split(',')
            .map((a: string) => a.trim())
            .filter(Boolean);

        } else {
          this.antecedents = [];
        }

        // =================================================
        // ✅ ALLERGIES
        // =================================================

        if (Array.isArray(patient.allergies)) {

          this.allergies = patient.allergies
            .map((a: any) => {

              if (typeof a === 'string') {
                return {
                  nom: a.trim(),
                  gravite: 'Légère' as const
                };
              }

              return {
                nom: String(a?.nom || a?.libelle || a?.name || '').trim(),
                gravite: (a?.gravite || a?.severite || 'Légère') as
                  'Légère' | 'Modérée' | 'Sévère'
              };

            })
            .filter((a: any) => a.nom !== '');

        } else if (
          typeof patient.allergies === 'string' &&
          patient.allergies.trim() !== ''
        ) {

          // Format texte : "Pénicilline (Sévère), Arachides (Modérée)"
          this.allergies = patient.allergies
            .split(',')
            .map((item: string) => {

              const match = item.match(/^(.+?)\s*\((.+?)\)\s*$/);

              if (match) {
                return {
                  nom: match[1].trim(),
                  gravite: (match[2].trim() as 'Légère' | 'Modérée' | 'Sévère')
                };
              }

              return {
                nom: item.trim(),
                gravite: 'Légère' as const
              };

            })
            .filter((a: any) => a.nom !== '');

        } else {
          this.allergies = [];
        }

        console.log('✅ ANTÉCÉDENTS :', this.antecedents);
        console.log('✅ ALLERGIES :', this.allergies);

        this.cdr.detectChanges();
      },

      error: (error: HttpErrorResponse) => {
        console.error('❌ ERREUR CHARGEMENT PATIENT :', error);
        // On ne bloque pas la consultation si le patient ne charge pas
      }
    });
  }


  // =====================================================
  // INITIALISER VUE MÉDECIN (liste globale)
  // =====================================================

  private initialiserVueMedecin(): void {

    this.mode = 'historique';
    this.patientId = '';

    const utilisateur = this.authService.me();

    if (!utilisateur) {
      console.error('❌ Aucun utilisateur connecté');
      this.chargement = false;
      return;
    }

    const idUtilisateur =
      utilisateur._id ||
      utilisateur.id ||
      utilisateur.authId ||
      '';

    if (!idUtilisateur) {
      console.error('❌ ID utilisateur introuvable');
      this.chargement = false;
      return;
    }

    console.log('👤 UTILISATEUR CONNECTÉ :', utilisateur);

    const userAny = utilisateur as any;

    const medecinIdDepuisUser =
      userAny.medecinId ||
      userAny.medecin?._id ||
      '';

    if (medecinIdDepuisUser) {
      this.medecinId = medecinIdDepuisUser;
      this.medecinUserId = idUtilisateur;
      this.chargerConsultations();
      return;
    }

    this.medecinService.getMedecins().subscribe({

      next: (response: any) => {

        const medecins = Array.isArray(response)
          ? response
          : response?.data || response?.medecins || [];

        const medecinTrouve = medecins.find((m: any) => {

          const ids = [
            m?.userId,
            m?.authId,
            m?.utilisateurId,
            m?.user?._id,
            m?.user?.id,
            m?.authentification?._id,
            m?.authentification?.id
          ];

          const matchId = ids.some(
            (id: any) => id && String(id) === String(idUtilisateur)
          );

          const emailMedecin =
            m?.email ||
            m?.user?.email ||
            m?.authentification?.email ||
            '';

          const matchEmail =
            emailMedecin &&
            utilisateur.email &&
            String(emailMedecin).toLowerCase() ===
            String(utilisateur.email).toLowerCase();

          return matchId || matchEmail;
        });

        if (medecinTrouve) {

          this.medecin = medecinTrouve;
          this.medecinId =
            medecinTrouve._id ||
            medecinTrouve.id ||
            '';
          this.medecinUserId = idUtilisateur;

          console.log('🩺 MÉDECIN CONNECTÉ :', this.medecinId);

          this.chargerConsultations();

        } else {

          console.warn(
            '⚠️ Aucun médecin associé à l\'utilisateur connecté'
          );

          this.medecinId = '';
          this.chargerConsultations();
        }
      },

      error: (error: HttpErrorResponse) => {

        console.error('❌ ERREUR CHARGEMENT MÉDECINS :', error);

        this.medecinId = '';
        this.chargerConsultations();
      }
    });
  }


  // =====================================================
  // DESTRUCTION
  // =====================================================

  ngOnDestroy(): void {
    if (this.routeSubscription) {
      this.routeSubscription.unsubscribe();
    }
  }


  // =====================================================
  // FORMAT DATE (YYYY-MM-DD)
  // =====================================================

  formatDate(valeur: string | Date): string {

    if (!valeur) return '';

    const date = new Date(valeur);

    if (isNaN(date.getTime())) return '';

    const annee = date.getFullYear();
    const mois = String(date.getMonth() + 1).padStart(2, '0');
    const jour = String(date.getDate()).padStart(2, '0');

    return `${annee}-${mois}-${jour}`;
  }


  // =====================================================
  // FORMAT AFFICHAGE LISTE
  // =====================================================

  formatDateAffichage(dateStr: string): string {

    if (!dateStr) return '';

    const date = new Date(dateStr);

    if (isNaN(date.getTime())) return dateStr;

    const mois = [
      'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
      'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'
    ];

    return `${date.getDate()} ${mois[date.getMonth()]} ${date.getFullYear()}`;
  }


  // =====================================================
  // CHARGER CONSULTATIONS
  // =====================================================

  chargerConsultations(): void {

    this.chargement = true;

    // ⭐ Mode LISTE → toutes les consultations du médecin
    if (this.mode === 'historique') {

      if (this.medecinId) {

        console.log('📋 Chargement consultations médecin :', this.medecinId);

        this.consultationService
          .findByMedecin(this.medecinId)
          .subscribe({

            next: (data: any[]) => {

              console.log('✅ CONSULTATIONS MÉDECIN :', data);

              this.consultations = Array.isArray(data) ? data : [];
              this.chargement = false;
              this.cdr.detectChanges();
            },

            error: (error: HttpErrorResponse) => {

              console.error('❌ ERREUR CONSULTATIONS MÉDECIN :', error);

              this.chargerToutesConsultations();
            }
          });

        return;
      }

      this.chargerToutesConsultations();
      return;
    }

    // ⭐ Mode NOUVELLE CONSULTATION → consultations du patient
    this.chargerConsultationsParPatient();
  }


  // =====================================================
  // FALLBACK : CHARGER TOUTES LES CONSULTATIONS + FILTRER
  // =====================================================

  private chargerToutesConsultations(): void {

    console.log('📋 Chargement de TOUTES les consultations');

    this.consultationService
      .getAll()
      .subscribe({

        next: (data: any[]) => {

          const toutes = Array.isArray(data) ? data : [];

          if (this.medecinId) {

            this.consultations = toutes.filter((c: any) => {

              const cMedecinId =
                typeof c.medecin === 'object'
                  ? (c.medecin?._id || c.medecin?.id)
                  : c.medecin;

              return String(cMedecinId) === String(this.medecinId);
            });

          } else {
            this.consultations = toutes;
          }

          console.log(
            '✅ CONSULTATIONS AFFICHÉES :',
            this.consultations.length
          );

          this.chargement = false;
          this.cdr.detectChanges();
        },

        error: (error: HttpErrorResponse) => {

          console.error('❌ ERREUR TOUTES CONSULTATIONS :', error);

          this.consultations = [];
          this.chargement = false;
          this.cdr.detectChanges();
        }
      });
  }


  // =====================================================
  // CHARGER CONSULTATIONS DU PATIENT
  // =====================================================

  private chargerConsultationsParPatient(): void {

    if (!this.patientId) {
      this.consultations = [];
      this.chargement = false;
      this.cdr.detectChanges();
      return;
    }

    this.consultationService
      .findByPatient(this.patientId)
      .subscribe({

        next: (data: any[]) => {

          this.consultations = Array.isArray(data) ? data : [];
          this.chargement = false;
          this.cdr.detectChanges();
        },

        error: (error: HttpErrorResponse) => {

          console.error('❌ ERREUR CONSULTATIONS PATIENT :', error);
          this.consultations = [];
          this.chargement = false;
          this.cdr.detectChanges();
        }
      });
  }


  // =====================================================
  // FILTRAGE LISTE
  // =====================================================

  get consultationsFiltrees(): any[] {

    const recherche = this.rechercheConsultation.trim().toLowerCase();

    return this.consultations.filter((consultation: any) => {

      if (recherche) {
        const nom = this.getNomPatientConsultation(consultation).toLowerCase();
        if (!nom.includes(recherche)) return false;
      }

      if (this.filtreStatutConsultation) {
        const statut = String(consultation.statut || '').toUpperCase();
        if (statut !== this.filtreStatutConsultation) return false;
      }

      if (this.filtreCetteSemaine) {

        const dateConsultation = new Date(consultation.date);
        if (isNaN(dateConsultation.getTime())) return false;

        const maintenant = new Date();

        const debutSemaine = new Date(maintenant);
        debutSemaine.setDate(maintenant.getDate() - (maintenant.getDay() || 7) + 1);
        debutSemaine.setHours(0, 0, 0, 0);

        const finSemaine = new Date(debutSemaine);
        finSemaine.setDate(debutSemaine.getDate() + 6);
        finSemaine.setHours(23, 59, 59, 999);

        if (dateConsultation < debutSemaine || dateConsultation > finSemaine) {
          return false;
        }
      }

      return true;
    });
  }


  // =====================================================
  // PAGINATION
  // =====================================================

  get consultationsPaginees(): any[] {

    const start =
      (this.currentPageConsultation - 1) * this.pageSizeConsultation;

    return this.consultationsFiltrees.slice(
      start,
      start + this.pageSizeConsultation
    );
  }


  get totalPagesConsultations(): number {
    return Math.max(
      1,
      Math.ceil(this.consultationsFiltrees.length / this.pageSizeConsultation)
    );
  }


  changerFiltreStatut(
    statut: '' | 'BROUILLON' | 'CLOTUREE' | 'A_VENIR'
  ): void {
    this.filtreStatutConsultation = statut;
    this.resetPageConsultations();
  }


  toggleFiltreCetteSemaine(): void {
    this.filtreCetteSemaine = !this.filtreCetteSemaine;
    this.resetPageConsultations();
  }


  resetPageConsultations(): void {
    this.currentPageConsultation = 1;
  }


  goToPageConsultations(page: number): void {
    this.currentPageConsultation = Math.min(
      Math.max(page, 1),
      this.totalPagesConsultations
    );
  }


  // =====================================================
  // HELPERS AFFICHAGE LISTE
  // =====================================================

  getNomPatientConsultation(consultation: any): string {

    if (!consultation) return 'Patient';

    const patient = consultation.patient;

    if (patient && typeof patient === 'object') {

      const prenom = patient.prenom || patient.firstName || '';
      const nom = patient.nom || patient.lastName || '';

      const nomComplet = `${prenom} ${nom}`.trim();

      if (nomComplet) return nomComplet;
    }

    return consultation.patientNom || 'Patient';
  }


  getInitialesPatientConsultation(consultation: any): string {

    const nom = this.getNomPatientConsultation(consultation);

    if (!nom || nom === 'Patient') return 'P';

    const morceaux = nom.trim().split(/\s+/);

    if (morceaux.length >= 2) {
      return (morceaux[0][0] + morceaux[1][0]).toUpperCase();
    }

    return nom[0].toUpperCase();
  }


  getDiagnosticConsultation(consultation: any): string {

    if (!consultation) return '';

    const diagnostic = consultation.diagnostic;

    if (Array.isArray(diagnostic) && diagnostic.length > 0) {
      return diagnostic.join(', ');
    }

    return String(diagnostic || consultation.motif || 'En cours');
  }


  getStatutClassConsultation(statut: string): string {

    const s = String(statut || '').toUpperCase();

    if (s === 'CLOTUREE') return 'cloturee';
    if (s === 'BROUILLON') return 'brouillon';
    if (s === 'A_VENIR') return 'a-venir';

    return 'brouillon';
  }


  mettreAJourDiagnostics(valeur: string): void {

    this.diagnostics = String(valeur || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    this.cdr.detectChanges();
  }


  // =====================================================
  // NOUVELLE CONSULTATION
  // ⚠️ NE TOUCHE PLUS AUX ANTÉCÉDENTS / ALLERGIES
  //    (chargés depuis le patient)
  // =====================================================

  nouvelleConsultation(motifInitial: string = ''): void {

    this.mode = 'nouvelle';
    this.consultationId = '';
    this.date = this.formatDate(new Date());

    this.motif = motifInitial;
    this.temperature = '';
    this.tension = '';
    this.frequenceCardiaque = '';
    this.poids = '';
    this.compteRendu = '';

    // ⚠️ Les antécédents et allergies sont chargés depuis le patient
    //    On NE les écrase PAS ici !
    // this.antecedents = [];   // ❌ retiré
    // this.allergies = [];     // ❌ retiré

    this.diagnostics = [];
    this.traitements = [];

    this.examens = [];

    this.medicaments = [];
    this.anciennesOrdonnances = [];
    this.prescriptionId = '';
    this.ordonnanceEnregistree = false;
    this.statut = 'BROUILLON';
    this.notePharmacien = '';

    this.resetExamen();

    this.nouvelAntecedent = '';
    this.nouvelleAllergie = '';
    this.nouvelleAllergieGravite = 'Légère';
    this.nouveauDiagnostic = '';
    this.nouveauTraitement = '';

    this.afficherAjoutAntecedent = false;
    this.afficherAjoutAllergie = false;
    this.afficherAjoutDiagnostic = false;
    this.afficherAjoutTraitement = false;
    this.formulaireActif = null;

    this.cdr.detectChanges();
  }


  // =====================================================
  // RETOUR HISTORIQUE
  // =====================================================

  retourHistorique(): void {

    this.mode = 'historique';
    this.formulaireActif = null;

    this.chargerConsultations();

    this.cdr.detectChanges();
  }


  // =====================================================
  // MODIFIER UNE CONSULTATION
  // =====================================================

  modifierConsultation(consultation: any): void {

    if (!consultation?._id) {
      this.alertService.error('Cette consultation ne peut pas être modifiée.');
      return;
    }

    console.log('📂 Chargement consultation :', consultation);

    this.consultationId = consultation._id;
    this.patientId = this.getEntityId(consultation.patient) || this.patientId;
    this.medecinId = this.getEntityId(consultation.medecin) || this.medecinId;
    this.date = this.formatDate(consultation.date);
    this.motif = consultation.motif || '';
    this.temperature = consultation.temperature || '';
    this.tension = consultation.tension || '';
    this.frequenceCardiaque = consultation.frequenceCardiaque || '';
    this.poids = consultation.poids || '';
    this.compteRendu = consultation.compteRendu || '';
    this.statut = consultation.statut || 'BROUILLON';

    // ✅ Récupérer le patient complet (pour l'affichage avatar/nom)
    if (consultation.patient && typeof consultation.patient === 'object') {
      this.patient = consultation.patient;
    } else {
      this.patient = {
        _id: this.patientId,
        nom: consultation.patientNom || '',
        prenom: consultation.patientPrenom || ''
      };
    }

    // ✅ Récupérer le médecin complet
    if (consultation.medecin && typeof consultation.medecin === 'object') {
      this.medecin = consultation.medecin;
    }

    // Antécédents
    this.antecedents = Array.isArray(consultation.antecedents)
      ? [...consultation.antecedents]
      : consultation.antecedents
        ? String(consultation.antecedents)
            .split(',')
            .map((a: string) => a.trim())
            .filter(Boolean)
        : [];

    // Allergies
    if (Array.isArray(consultation.allergies)) {
      this.allergies = consultation.allergies.map((a: any) => {
        if (typeof a === 'string') {
          return { nom: a.trim(), gravite: 'Légère' as const };
        }
        return {
          nom: String(a?.nom || a?.libelle || '').trim(),
          gravite: (a?.gravite || 'Légère') as 'Légère' | 'Modérée' | 'Sévère'
        };
      });
    } else if (typeof consultation.allergies === 'string' && consultation.allergies.trim()) {
      this.allergies = consultation.allergies
        .split(',')
        .map((item: string) => {
          const match = item.match(/^(.+?)\s*\((.+?)\)\s*$/);
          if (match) {
            return {
              nom: match[1].trim(),
              gravite: (match[2].trim() as 'Légère' | 'Modérée' | 'Sévère')
            };
          }
          return { nom: item.trim(), gravite: 'Légère' as const };
        })
        .filter((a: any) => a.nom);
    } else {
      this.allergies = [];
    }

    // Diagnostics
    this.diagnostics = Array.isArray(consultation.diagnostic)
      ? [...consultation.diagnostic]
      : consultation.diagnostic
        ? [consultation.diagnostic]
        : [];

    // Traitements
    this.traitements = Array.isArray(consultation.traitement)
      ? [...consultation.traitement]
      : consultation.traitement
        ? [consultation.traitement]
        : [];

    // ✅ Récupérer les examens et l'ordonnance associés à cette consultation
    this.chargerDonneesConsultation(this.consultationId);

    // ✅ Reset du formulaire actif
    this.formulaireActif = null;

    // ✅ Basculer en mode édition
    this.mode = 'nouvelle';

    this.alertService.info('Consultation chargée pour modification.');
    this.cdr.detectChanges();
  }


  // =====================================================
  // RÉCUPÉRER ID D'UNE ENTITÉ (patient, médecin, etc.)
  // =====================================================

  private getEntityId(entity: any): string {

    if (!entity) return '';

    if (typeof entity === 'string') {
      return entity;
    }

    return (
      entity._id ||
      entity.id ||
      entity.userId ||
      entity.authId ||
      ''
    );
  }


  // =====================================================
  // ✅ CHARGER EXAMENS + ORDONNANCE D'UNE CONSULTATION
  // =====================================================

  private chargerDonneesConsultation(consultationId: string): void {

    if (!consultationId) return;

    // ⭐ Charger les examens liés à la consultation
    this.examenService.findByConsultation(consultationId).subscribe({

      next: (data: any) => {

        const liste = Array.isArray(data)
          ? data
          : data?.data || data?.examens || [];

        this.examens = liste;
        console.log('✅ EXAMENS CHARGÉS :', this.examens);
        this.cdr.detectChanges();
      },

      error: (error: HttpErrorResponse) => {
        console.error('❌ ERREUR CHARGEMENT EXAMENS :', error);
        this.examens = [];
      }
    });

    // ⭐ Charger l'ordonnance (prescription) liée à la consultation
    this.prescriptionService.findByConsultation(consultationId).subscribe({

      next: (data: any) => {

        const liste = Array.isArray(data)
          ? data
          : data?.data || data?.prescriptions || [];

        if (liste.length > 0) {

          const derniere = liste[0];
          this.prescriptionId = derniere._id || '';
          this.medicaments = Array.isArray(derniere.medicaments)
            ? [...derniere.medicaments]
            : [];
          this.notePharmacien = derniere.notePharmacien || '';
          this.ordonnanceEnregistree = true;
          this.statut = derniere.statut || 'ENREGISTREE';

          console.log('✅ ORDONNANCE CHARGÉE :', this.medicaments);

        } else {
          this.medicaments = [];
          this.prescriptionId = '';
          this.ordonnanceEnregistree = false;
        }

        this.anciennesOrdonnances = liste;
        this.cdr.detectChanges();
      },

      error: (error: HttpErrorResponse) => {
        console.error('❌ ERREUR CHARGEMENT ORDONNANCE :', error);
        this.medicaments = [];
        this.anciennesOrdonnances = [];
      }
    });
  }


  // =====================================================
  // FORMULAIRES ACTIONS
  // =====================================================

  ouvrirPrescription(): void {

    if (this.formulaireActif === 'prescription') {
      this.formulaireActif = null;
      this.cdr.detectChanges();
      return;
    }

    this.formulaireActif = 'prescription';
    this.examenEnregistre = false;

    if (this.medicaments.length === 0) {
      this.ajouterMedicament();
    }

    this.chargerAnciennesOrdonnances();
    this.cdr.detectChanges();
  }


  ouvrirExamen(): void {

    if (this.formulaireActif === 'examen') {
      this.formulaireActif = null;
      this.cdr.detectChanges();
      return;
    }

    this.formulaireActif = 'examen';
    this.ordonnanceEnregistree = false;
    this.cdr.detectChanges();
  }


  ouvrirCompteRendu(): void {

    if (this.formulaireActif === 'compteRendu') {
      this.formulaireActif = null;
      this.cdr.detectChanges();
      return;
    }

    this.formulaireActif = 'compteRendu';
    this.cdr.detectChanges();
  }


  fermerFormulaire(): void {
    this.formulaireActif = null;
    this.cdr.detectChanges();
  }


  // =====================================================
  // ANTECEDENT
  // =====================================================

  ajouterAntecedent(): void {

    const valeur = this.nouvelAntecedent.trim();

    if (!valeur) return;

    this.antecedents.push(valeur);
    this.nouvelAntecedent = '';
    this.afficherAjoutAntecedent = false;

    this.cdr.detectChanges();
  }


  supprimerAntecedent(index: number): void {

    if (index >= 0 && index < this.antecedents.length) {
      this.antecedents.splice(index, 1);
      this.cdr.detectChanges();
    }
  }


  // =====================================================
  // ALLERGIE
  // =====================================================

  ajouterAllergie(): void {

    const valeur = this.nouvelleAllergie.trim();

    if (!valeur) return;

    this.allergies.push({
      nom: valeur,
      gravite: this.nouvelleAllergieGravite
    });

    this.nouvelleAllergie = '';
    this.nouvelleAllergieGravite = 'Légère';
    this.afficherAjoutAllergie = false;

    this.cdr.detectChanges();
  }


  supprimerAllergie(index: number): void {

    if (index >= 0 && index < this.allergies.length) {
      this.allergies.splice(index, 1);
      this.cdr.detectChanges();
    }
  }


  // =====================================================
  // DIAGNOSTIC
  // =====================================================

  ajouterDiagnostic(): void {

    const valeur = this.nouveauDiagnostic.trim();

    if (!valeur) return;

    this.diagnostics.push(valeur);
    this.nouveauDiagnostic = '';
    this.afficherAjoutDiagnostic = false;

    this.cdr.detectChanges();
  }


  supprimerDiagnostic(index: number): void {

    if (index >= 0 && index < this.diagnostics.length) {
      this.diagnostics.splice(index, 1);
      this.cdr.detectChanges();
    }
  }


  // =====================================================
  // TRAITEMENT
  // =====================================================

  ajouterTraitement(): void {

    const valeur = this.nouveauTraitement.trim();

    if (!valeur) return;

    this.traitements.push(valeur);
    this.nouveauTraitement = '';
    this.afficherAjoutTraitement = false;

    this.cdr.detectChanges();
  }


  supprimerTraitement(index: number): void {

    if (index >= 0 && index < this.traitements.length) {
      this.traitements.splice(index, 1);
      this.cdr.detectChanges();
    }
  }


  // =====================================================
  // RESET EXAMEN
  // =====================================================

  private resetExamen(): void {

    this.examen = {
      type: TypeExamen.LABORATOIRE,
      examen: '',
      priorite: PrioriteExamen.NORMALE,
      laboratoire: '',
      contexteClinique: ''
    };

    this.examenEnregistre = false;
  }


  // =====================================================
  // ENREGISTRER EXAMEN
  // =====================================================

  enregistrerExamen(): void {

    if (!this.patientId) {
      this.alertService.error('Aucun patient sélectionné.');
      return;
    }

    if (!this.medecinId) {
      this.alertService.error('Aucun médecin sélectionné.');
      return;
    }

    if (!this.consultationId) {
      this.alertService.error(
        'Veuillez d’abord enregistrer la consultation en brouillon.'
      );
      return;
    }

    if (!this.examen.examen.trim()) {
      this.alertService.error('Veuillez saisir le nom de l’examen.');
      return;
    }

    const payload = {
      consultation: this.consultationId,
      patient: this.patientId,
      medecin: this.medecinId,
      type: this.examen.type,
      examen: this.examen.examen,
      priorite: this.examen.priorite,
      laboratoire: this.examen.laboratoire,
      contexteClinique: this.examen.contexteClinique,
      statut: StatutExamen.EN_ATTENTE
    };

    this.examenService.create(payload).subscribe({

      next: (result: any) => {

        this.examens.push(result);
        this.examenEnregistre = true;

        this.alertService.success(
          'Demande d’examen enregistrée avec succès.'
        );

        this.resetExamen();
        this.formulaireActif = null;
        this.cdr.detectChanges();
      },

      error: (error: HttpErrorResponse) => {

        console.error('ERREUR EXAMEN :', error);

        this.alertService.error(
          error.error?.message ||
          'Erreur lors de l’enregistrement de la demande d’examen.'
        );
      }
    });
  }


  // =====================================================
  // PRESCRIPTION
  // =====================================================

  ajouterMedicament(): void {

    this.medicaments.push({
      nom: '',
      posologie: '',
      duree: '',
      quantite: ''
    });

    this.cdr.detectChanges();
  }


  supprimerMedicament(index: number): void {

    if (index >= 0 && index < this.medicaments.length) {
      this.medicaments.splice(index, 1);
      this.cdr.detectChanges();
    }
  }


  // =====================================================
  // CHARGER ANCIENNES ORDONNANCES
  // =====================================================

  chargerAnciennesOrdonnances(): void {

    if (!this.patientId) {
      console.warn('Impossible de charger les ordonnances : patientId absent.');
      return;
    }

    this.prescriptionService.findByPatient(this.patientId).subscribe({

      next: (data: any[]) => {
        this.anciennesOrdonnances = data || [];
        this.cdr.detectChanges();
      },

      error: (error: HttpErrorResponse) => {
        console.error('ERREUR CHARGEMENT ORDONNANCES :', error);
        this.anciennesOrdonnances = [];
      }
    });
  }


  // =====================================================
  // ENREGISTRER ORDONNANCE
  // =====================================================

  enregistrer(): void {

    if (!this.patientId) {
      this.alertService.error('Aucun patient sélectionné.');
      return;
    }

    if (!this.medecinId) {
      this.alertService.error('Aucun médecin sélectionné.');
      return;
    }

    if (!this.consultationId) {
      this.alertService.error(
        'Veuillez d’abord enregistrer la consultation en brouillon.'
      );
      return;
    }

    const medicamentsValides = this.medicaments.filter(
      (medicament: any) =>
        medicament.nom && medicament.nom.trim() !== ''
    );

    if (medicamentsValides.length === 0) {
      this.alertService.error('Veuillez ajouter au moins un médicament.');
      return;
    }

    const medicamentIncomplet = medicamentsValides.find(
      (medicament: any) =>
        !medicament.posologie || medicament.posologie.trim() === '' ||
        !medicament.duree || medicament.duree.trim() === '' ||
        !medicament.quantite || medicament.quantite.trim() === ''
    );

    if (medicamentIncomplet) {
      this.alertService.error(
        'Veuillez renseigner la posologie, la durée et la quantité de chaque médicament.'
      );
      return;
    }

    const payload = {
      consultation: this.consultationId,
      patient: this.patientId,
      medecin: this.medecinId,
      medicaments: medicamentsValides,
      notePharmacien: this.notePharmacien,
      statut: this.statut
    };

    this.enregistrement = true;

    this.prescriptionService.create(payload).subscribe({

      next: (result: any) => {

        this.enregistrement = false;
        this.prescriptionId = result?._id || '';
        this.ordonnanceEnregistree = true;
        this.statut = result?.statut || 'ENREGISTREE';

        if (result) {
          this.anciennesOrdonnances.unshift(result);
        }

        if (this.prescriptionId) {
          localStorage.setItem('prescriptionId', this.prescriptionId);
        }

        this.alertService.success('Ordonnance enregistrée avec succès.');

        this.formulaireActif = null;
        this.cdr.detectChanges();
      },

      error: (error: HttpErrorResponse) => {

        this.enregistrement = false;

        console.error('ERREUR ORDONNANCE :', error);

        this.alertService.error(
          error.error?.message ||
          'Erreur lors de l’enregistrement de l’ordonnance.'
        );
      }
    });
  }


  // =====================================================
  // ANNULER ORDONNANCE
  // =====================================================

  annuler(): void {

    this.medicaments = [];
    this.ordonnanceEnregistree = false;
    this.prescriptionId = '';
    this.notePharmacien = '';
    this.formulaireActif = null;

    this.cdr.detectChanges();
  }


  // =====================================================
  // NOMS DES MEDICAMENTS
  // =====================================================

  getNomsMedicaments(ordonnance: any): string {

    if (!ordonnance || !Array.isArray(ordonnance.medicaments)) {
      return '';
    }

    return ordonnance.medicaments
      .map((medicament: any) => medicament?.nom || '')
      .filter((nom: string) => nom.trim() !== '')
      .join(', ');
  }


  // =====================================================
  // SUPPRIMER ORDONNANCE
  // =====================================================

  archiver(id: string): void {

    if (!id) return;

    if (!confirm('Voulez-vous supprimer cette ordonnance ?')) return;

    this.prescriptionService.delete(id).subscribe({

      next: () => {

        this.anciennesOrdonnances =
          this.anciennesOrdonnances.filter(
            (ordonnance: any) => ordonnance._id !== id
          );

        this.alertService.success('Ordonnance supprimée avec succès.');
        this.cdr.detectChanges();
      },

      error: (error: HttpErrorResponse) => {

        console.error('ERREUR SUPPRESSION ORDONNANCE :', error);

        this.alertService.error(
          error.error?.message ||
          'Erreur lors de la suppression de l’ordonnance.'
        );
      }
    });
  }


  // =====================================================
  // TELECHARGER PDF
  // =====================================================

  telechargerPDF(): void {

    if (!this.prescriptionId) {
      this.alertService.error('Aucune ordonnance enregistrée.');
      return;
    }

    this.prescriptionService.downloadPDF(this.prescriptionId).subscribe({

      next: (blob: Blob) => {

        const url = window.URL.createObjectURL(blob);
        const lien = document.createElement('a');

        lien.href = url;
        lien.download = `ordonnance-${this.prescriptionId}.pdf`;

        document.body.appendChild(lien);
        lien.click();
        document.body.removeChild(lien);

        window.URL.revokeObjectURL(url);
      },

      error: (error: HttpErrorResponse) => {

        console.error('ERREUR PDF :', error);

        this.alertService.error(
          'Impossible de télécharger l’ordonnance PDF.'
        );
      }
    });
  }


  // =====================================================
  // ENREGISTRER BROUILLON CONSULTATION
  // =====================================================

  enregistrerBrouillon(): void {

    if (!this.patientId) {
      this.alertService.error('Aucun patient sélectionné.');
      return;
    }

    if (!this.medecinId) {
      this.alertService.error('Aucun médecin sélectionné.');
      return;
    }

    if (this.enregistrement) return;

    const data = this.construireDonnees(StatutConsultation.BROUILLON);

    this.enregistrement = true;

    const requete = this.consultationId
      ? this.consultationService.update(this.consultationId, data)
      : this.consultationService.create(data);

    requete.subscribe({

      next: (consultation: any) => {

        if (consultation?._id) {
          this.consultationId = consultation._id;
          localStorage.setItem('consultationId', this.consultationId);
        }

        this.enregistrement = false;

        this.alertService.success(
          this.consultationId
            ? 'Brouillon mis à jour.'
            : 'Consultation enregistrée en brouillon.'
        );

        this.cdr.detectChanges();
      },

      error: (error: HttpErrorResponse) => {

        this.enregistrement = false;

        console.error('ERREUR CRÉATION CONSULTATION :', error);

        this.alertService.error(
          error.error?.message ||
          'Erreur lors de l’enregistrement.'
        );
      }
    });
  }


  // =====================================================
  // CLOTURER CONSULTATION
  // =====================================================

  cloturerConsultation(): void {

    if (!this.patientId) {
      this.alertService.error('Aucun patient sélectionné.');
      return;
    }

    if (!this.medecinId) {
      this.alertService.error('Aucun médecin sélectionné.');
      return;
    }

    if (!confirm('Voulez-vous clôturer cette consultation ?')) return;

    const data = this.construireDonnees(StatutConsultation.CLOTUREE);

    this.enregistrement = true;

    const requete = this.consultationId
      ? this.consultationService.update(this.consultationId, data)
      : this.consultationService.create(data);

    requete.subscribe({

      next: (consultation: any) => {

        this.enregistrement = false;

        if (consultation?._id) {
          this.consultationId = consultation._id;
          localStorage.setItem('patientId', this.patientId);
          localStorage.setItem('consultationId', this.consultationId);
        }

        if (this.rdvId) {
          this.rendezVousService
            .updateStatut(this.rdvId, 'EFFECTUE')
            .subscribe({
              next: () => console.log('✅ RDV mis à jour : EFFECTUE'),
              error: (error: HttpErrorResponse) =>
                console.error('❌ ERREUR MAJ STATUT RDV :', error)
            });
        }

        this.alertService.success('Consultation clôturée avec succès.');

        this.mode = 'historique';
        this.formulaireActif = null;

        this.chargerConsultations();
      },

      error: (error: HttpErrorResponse) => {

        this.enregistrement = false;

        console.error('ERREUR CLÔTURE :', error);

        this.alertService.error(
          error.error?.message ||
          'Erreur lors de la clôture de la consultation.'
        );
      }
    });
  }


  // =====================================================
  // CONSTRUIRE DONNEES CONSULTATION
  // =====================================================

  private construireDonnees(
    statut: StatutConsultation = StatutConsultation.BROUILLON
  ): any {

    const data = {
      patient: this.patientId,
      medecin: this.medecinId,
      rendezVous: this.rdvId || undefined,
      date: this.date,
      motif: this.motif,
      temperature: this.temperature,
      tension: this.tension,
      frequenceCardiaque: this.frequenceCardiaque,
      poids: this.poids,
      antecedents: this.antecedents,
      allergies: this.allergies,
      diagnostic: this.diagnostics,
      traitement: this.traitements,
      compteRendu: this.compteRendu,
      statut: statut
    };

    return data;
  }


  // =====================================================
  // NOM MEDECIN
  // =====================================================

  getNomMedecin(consultation: any): string {

    if (consultation?.medecin) {

      if (typeof consultation.medecin === 'string') {
        return consultation.medecin;
      }

      const prenom = consultation.medecin.prenom || '';
      const nom = consultation.medecin.nom || '';

      const nomComplet = `${prenom} ${nom}`.trim();

      return nomComplet || 'Médecin';
    }

    return 'Médecin';
  }


  // =====================================================
  // STATUT CONSULTATION
  // =====================================================

  getStatutLabel(statut: StatutConsultation | string): string {

    const s = String(statut || '').toUpperCase();

    switch (s) {

      case 'BROUILLON':
        return 'Brouillon';

      case 'CLOTUREE':
        return 'Clôturée';

      case 'A_VENIR':
        return 'À venir';

      default:
        return s || 'Brouillon';
    }
  }


  // =====================================================
  // VERIFIER SI UNE ORDONNANCE EST ENREGISTREE
  // =====================================================

  hasOrdonnance(): boolean {
    return (
      this.ordonnanceEnregistree ||
      this.medicaments.some((m) => m.nom && m.nom.trim() !== '')
    );
  }


  // =====================================================
  // COMPTER LES MEDICAMENTS
  // =====================================================

  getNbMedicaments(): number {
    return this.medicaments.filter(
      (m) => m.nom && m.nom.trim() !== ''
    ).length;
  }


  // =====================================================
  // GETTER POUR LE TEMPLATE
  // =====================================================

  get prescriptionResume(): string {

    const nb = this.getNbMedicaments();

    if (nb === 0) return '';

    return `${nb} médicament${nb > 1 ? 's' : ''}`;
  }


  // =====================================================
  // ENREGISTRER COMPTE-RENDU
  // =====================================================

  enregistrerCompteRendu(): void {

    if (!this.patientId) {
      this.alertService.error('Aucun patient sélectionné.');
      return;
    }

    if (!this.medecinId) {
      this.alertService.error('Aucun médecin sélectionné.');
      return;
    }

    if (!this.consultationId) {
      this.alertService.error(
        'Veuillez d’abord enregistrer la consultation en brouillon.'
      );
      return;
    }

    if (!this.compteRendu || this.compteRendu.trim() === '') {
      this.alertService.error('Veuillez rédiger le compte-rendu.');
      return;
    }

    const payload = {
      consultation: this.consultationId,
      patient: this.patientId,
      medecin: this.medecinId,
      motif: this.motif,
      diagnostic: this.diagnostics,
      traitement: this.traitements,
      compteRendu: this.compteRendu,
      statut: StatutConsultation.COMPTE_RENDU_FAIT
    };

    this.enregistrement = true;

    this.consultationService.update(this.consultationId, payload).subscribe({

      next: (result: any) => {

        this.enregistrement = false;

        this.alertService.success(
          'Compte-rendu enregistré avec succès.'
        );

        this.formulaireActif = null;
        this.cdr.detectChanges();
      },

      error: (error: HttpErrorResponse) => {

        this.enregistrement = false;

        console.error('ERREUR COMPTE-RENDU :', error);

        this.alertService.error(
          error.error?.message ||
          'Erreur lors de l’enregistrement du compte-rendu.'
        );
      }
    });
  }
}