// src/app/examen/examen.ts

import { Component, Inject, Input, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../services/auth.service';
import { MedecinService } from '../services/medecin.service';

import {
  ExamenService,
  CreateExamenDto,
  Examen as ExamenModel
} from '../services/examen.service';


@Component({
  selector: 'app-examen',
  standalone: true,

  imports: [
    CommonModule,
    FormsModule
  ],

  templateUrl: './examen.html',
  styleUrls: ['./examen.css']
})
export class Examen implements OnInit {

  // =========================================================
  // IDS REÇUS
  // =========================================================

  @Input() consultationId: string = '';
  @Input() patientId: string = '';
  @Input() medecinId: string = '';
  @Input() formulaireActif: string | null = 'examen';


  // =========================================================
  // ÉTAT
  // =========================================================

  examenEnregistre = false;
  chargement = false;
  messageSucces = '';
  messageErreur = '';
  private readonly isBrowser: boolean;

  // Filtre actif
  filtreActif: 'TOUS' | 'EN_ATTENTE' | 'RESULTAT_RECU' = 'TOUS';

  // Modale
  showFormModal = false;


  // =========================================================
  // FORMULAIRE EXAMEN
  // =========================================================

  formulaireExamen: CreateExamenDto = {
    consultation: '',
    patient: '',
    medecin: '',
    type: 'LABORATOIRE',
    examen: '',
    priorite: 'NORMALE',
    laboratoire: '',
    contexteClinique: ''
  };


  // =========================================================
  // DEMANDES
  // =========================================================

  demandes: ExamenModel[] = [];


  // =========================================================
  // CONSTRUCTEUR
  // =========================================================

  constructor(
    private examenService: ExamenService,
    private authService: AuthService,
    private medecinService: MedecinService,
    @Inject(PLATFORM_ID) platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }


  // =========================================================
  // INIT
  // =========================================================

  ngOnInit(): void {

    this.formulaireExamen.consultation = this.consultationId;
    this.formulaireExamen.patient = this.patientId;
    this.formulaireExamen.medecin = this.medecinId;

    if (this.patientId) {
      this.chargerDemandes();
      return;
    }

    if (!this.isBrowser) return;

    if (this.medecinId) {
      this.chargerDemandesParMedecin(this.medecinId);
      return;
    }

    this.chargerProfilMedecin();
  }


  // =========================================================
  // FILTRES
  // =========================================================

  changerFiltre(filtre: 'TOUS' | 'EN_ATTENTE' | 'RESULTAT_RECU'): void {
    this.filtreActif = filtre;
  }


  get demandesFiltrees(): ExamenModel[] {

    if (this.filtreActif === 'TOUS') {
      return this.demandes;
    }

    return this.demandes.filter(
      (d: any) => d.statut === this.filtreActif
    );
  }


  get nbToutes(): number {
    return this.demandes.length;
  }


  get nbEnAttente(): number {
    return this.demandes.filter(
      (d: any) => d.statut === 'EN_ATTENTE'
    ).length;
  }


  get nbResultatRecu(): number {
    return this.demandes.filter(
      (d: any) => d.statut === 'RESULTAT_RECU'
    ).length;
  }


  // =========================================================
  // MODALE
  // =========================================================

  ouvrirFormulaire(): void {
    this.showFormModal = true;
    this.messageSucces = '';
    this.messageErreur = '';
  }


  fermerFormulaire(): void {
    this.showFormModal = false;
    this.reinitialiserFormulaire();
  }


  // =========================================================
  // ENVOYER LA DEMANDE
  // =========================================================

  envoyerDemande(): void {

    this.messageErreur = '';
    this.messageSucces = '';

    if (!this.consultationId) {
      this.messageErreur = 'La consultation est obligatoire.';
      return;
    }

    if (!this.patientId) {
      this.messageErreur = 'Le patient est obligatoire.';
      return;
    }

    if (!this.medecinId) {
      this.messageErreur = 'Le médecin est obligatoire.';
      return;
    }

    if (!this.formulaireExamen.examen.trim()) {
      this.messageErreur = 'Veuillez sélectionner ou saisir un examen.';
      return;
    }

    const payload: CreateExamenDto = {
      consultation: this.consultationId,
      patient: this.patientId,
      medecin: this.medecinId,
      type: this.formulaireExamen.type,
      examen: this.formulaireExamen.examen,
      priorite: this.formulaireExamen.priorite,
      laboratoire: this.formulaireExamen.laboratoire || undefined,
      contexteClinique: this.formulaireExamen.contexteClinique || undefined
    };

    console.log('DEMANDE EXAMEN ENVOYEE :', payload);

    this.chargement = true;

    this.examenService.create(payload).subscribe({

      next: (response) => {

        console.log('EXAMEN ENREGISTRE :', response);

        this.chargement = false;
        this.examenEnregistre = true;
        this.messageSucces = 'La demande d’examen a été enregistrée.';

        this.chargerDemandes();
        this.reinitialiserFormulaire();

        // Fermer la modale après un court délai
        setTimeout(() => {
          this.showFormModal = false;
          this.messageSucces = '';
        }, 1200);
      },

      error: (error) => {

        console.error('ERREUR CREATION EXAMEN :', error);

        this.chargement = false;

        this.messageErreur =
          error?.error?.message ||
          'Erreur lors de l’enregistrement de la demande.';
      }
    });
  }


  // =========================================================
  // CHARGER LES DEMANDES
  // =========================================================

  chargerDemandes(): void {

    if (!this.patientId) return;

    this.chargement = true;
    this.messageErreur = '';
    this.examenService.getDemandes(this.patientId).subscribe({

      next: (data) => {
        console.log('DEMANDES EXAMENS :', data);
        this.demandes = this.extraireListe(data);
        this.chargement = false;
      },

      error: (error) => {
        console.error('ERREUR CHARGEMENT EXAMENS :', error);
        this.demandes = [];
        this.chargement = false;
        this.messageErreur = 'Impossible de charger les demandes d’examen.';
      }
    });
  }

  private chargerProfilMedecin(): void {
    const user = this.authService.getCurrentUser();
    const userId = String(user?._id || user?.id || user?.authId || '');
    const email = String(user?.email || '').trim().toLowerCase();

    if (!userId && !email) {
      this.messageErreur = 'Impossible d’identifier le médecin connecté.';
      return;
    }

    this.chargement = true;
    this.medecinService.getMedecins().subscribe({
      next: (response: any) => {
        const medecins = this.extraireListe<any>(response);
        const medecin = medecins.find((item: any) => {
          const ids = [
            item?.userId,
            item?.authId,
            item?.utilisateurId,
            item?.user?._id,
            item?.user?.id,
            item?.user?.authId,
            item?.authentification?._id,
            item?.authentification?.id
          ];
          const medecinEmail = String(
            item?.email || item?.user?.email || item?.authentification?.email || ''
          ).trim().toLowerCase();

          return ids.some((id: any) => id && String(id) === userId)
            || (!!email && medecinEmail === email);
        });
        const medecinId = String(medecin?._id || medecin?.id || '');

        if (!medecinId) {
          this.chargement = false;
          this.messageErreur = 'Votre profil médecin est introuvable.';
          return;
        }

        this.medecinId = medecinId;
        this.formulaireExamen.medecin = medecinId;
        this.chargerDemandesParMedecin(medecinId);
      },
      error: (error) => {
        console.error('ERREUR CHARGEMENT PROFIL MÉDECIN :', error);
        this.chargement = false;
        this.messageErreur = 'Impossible de charger votre profil médecin.';
      }
    });
  }

  private chargerDemandesParMedecin(medecinId: string): void {
    this.chargement = true;
    this.messageErreur = '';

    this.examenService.getDemandesParMedecin(medecinId).subscribe({
      next: (response: any) => {
        this.demandes = this.extraireListe(response);
        this.chargement = false;
      },
      error: (error) => {
        console.error('ERREUR CHARGEMENT EXAMENS MÉDECIN :', error);
        this.demandes = [];
        this.chargement = false;
        this.messageErreur = 'Impossible de charger les examens du médecin.';
      }
    });
  }

  private extraireListe<T = ExamenModel>(response: any): T[] {
    if (Array.isArray(response)) return response;

    const collections = [
      response?.data,
      response?.items,
      response?.examens,
      response?.demandes
    ];
    const collection = collections.find(Array.isArray);
    return collection || [];
  }


  // =========================================================
  // RÉINITIALISER
  // =========================================================

  reinitialiserFormulaire(): void {
    this.formulaireExamen = {
      consultation: this.consultationId,
      patient: this.patientId,
      medecin: this.medecinId,
      type: 'LABORATOIRE',
      examen: '',
      priorite: 'NORMALE',
      laboratoire: '',
      contexteClinique: ''
    };
  }


  // =========================================================
  // HELPERS AFFICHAGE
  // =========================================================

  getInitialesPatient(demande: any): string {

    if (!demande?.patient) return 'P';

    const patient = demande.patient;

    if (typeof patient === 'object') {
      const prenom = patient.prenom || '';
      const nom = patient.nom || '';

      const initiales =
        (prenom.charAt(0) || '') + (nom.charAt(0) || '');

      return initiales.toUpperCase() || 'P';
    }

    return 'P';
  }


  getNomPatientExamen(demande: any): string {

    if (!demande?.patient) return 'Patient';

    if (typeof demande.patient === 'object') {
      const prenom = demande.patient.prenom || '';
      const nom = demande.patient.nom || '';
      const nomComplet = `${prenom} ${nom}`.trim();
      return nomComplet || 'Patient';
    }

    return 'Patient';
  }


  getDateInfoExamen(demande: any): string {

    const date = demande.createdAt
      ? this.formatDateLongue(demande.createdAt)
      : '';

    const labo = demande.laboratoire
      ? ` · ${demande.laboratoire}`
      : '';

    if (demande.statut === 'RESULTAT_RECU' && demande.dateResultat) {
      return `Résultat reçu le ${this.formatDateLongue(demande.dateResultat)}${labo}`;
    }

    if (date) {
      return `Demandée le ${date}${labo}`;
    }

    return '';
  }


  getBadgeLabelExamen(statut: string): string {

    const s = String(statut || '').toUpperCase();

    if (s === 'EN_ATTENTE') return 'En attente';
    if (s === 'RESULTAT_RECU') return 'Résultat reçu';
    if (s === 'ANNULE') return 'Annulé';

    return statut || '—';
  }


  getBadgeClassExamen(statut: string): string {

    const s = String(statut || '').toUpperCase();

    if (s === 'EN_ATTENTE') return 'badge-attente';
    if (s === 'RESULTAT_RECU') return 'badge-recue';
    if (s === 'ANNULE') return 'badge-annule';

    return 'badge-attente';
  }


  formatDateLongue(date: string | undefined): string {

    if (!date) return '';

    const d = new Date(date);
    if (isNaN(d.getTime())) return '';

    const mois = [
      'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
      'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'
    ];

    return `${d.getDate()} ${mois[d.getMonth()]} ${d.getFullYear()}`;
  }
}