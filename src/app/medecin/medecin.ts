// src/app/medecin/medecin.ts

import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AlertService } from '../services/alert.service';
import {
  HoraireJourMedecin,
  HorairesMedecin,
  MedecinPayload,
  MedecinService
} from '../services/medecin.service';
import { TypeMedecin } from '../models/typeMedcin.enums';


// =========================================================
// INTERFACES
// =========================================================

interface JourCabinet {
  actif: boolean;
  ouverture: string;
  fermeture: string;
  pauseDebut: string;
  pauseFin: string;
  sansPause: boolean;
}


interface HorairesCabinet {
  lundi: JourCabinet;
  mardi: JourCabinet;
  mercredi: JourCabinet;
  jeudi: JourCabinet;
  vendredi: JourCabinet;
  samedi: JourCabinet;
  dimanche: JourCabinet;
}


@Component({
  selector: 'app-medecin',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './medecin.html',
  styleUrls: ['./medecin.css']
})
export class Medecin implements OnInit {


  // =========================================================
  // API
  // =========================================================

  private apiCabinet = 'http://localhost:3000/api/horaires-cabinet';


  // =========================================================
  // DONNÉES
  // =========================================================

  medecins: any[] = [];
  specialites = Object.values(TypeMedecin);

  // =========================================================
  // HORAIRES DU CABINET (référence)
  // =========================================================

  horairesCabinet: HorairesCabinet | null = null;
  horairesMedecin: HorairesMedecin = this.horairesVides();
  readonly joursSemaine: { key: keyof HorairesCabinet; label: string }[] = [
    { key: 'lundi', label: 'Lundi' },
    { key: 'mardi', label: 'Mardi' },
    { key: 'mercredi', label: 'Mercredi' },
    { key: 'jeudi', label: 'Jeudi' },
    { key: 'vendredi', label: 'Vendredi' },
    { key: 'samedi', label: 'Samedi' },
    { key: 'dimanche', label: 'Dimanche' }
  ];


  // =========================================================
  // MODALE FORMULAIRE
  // =========================================================

  showForm = false;
  isEditMode = false;
  selectedMedecinId: string | null = null;
  isSaving = false;


  // =========================================================
  // FICHE DÉTAILLÉE
  // =========================================================

  medecinSelectionne: any = null;
  afficherFiche = false;


  // =========================================================
  // CHAMPS DU FORMULAIRE (modale)
  // =========================================================

  formNom = '';
  formPrenom = '';
  formEmail = '';
  formTelephone = '';
  formNumeroOrdre = '';
  formSpecialite = '';
  formAdresse = '';


  // =========================================================
  // CHAMPS DE LA FICHE
  // =========================================================

  ficheNom = '';
  fichePrenom = '';
  ficheSpecialite = '';
  ficheNumeroOrdre = '';
  ficheEmail = '';
  ficheTelephone = '';
  ficheAdresse = '';


  // =========================================================
  // CONSTRUCTEUR
  // =========================================================

  constructor(
    private http: HttpClient,
    private medecinService: MedecinService,
    private alertService: AlertService
  ) {}


  // =========================================================
  // INIT
  // =========================================================

  ngOnInit(): void {

    // 1. Charger les horaires du cabinet (référence)
    this.chargerHorairesCabinet();

    // 2. Charger les médecins
    this.loadMedecins();
  }


  // =========================================================
  // CHARGER LES HORAIRES DU CABINET
  // =========================================================

  chargerHorairesCabinet(): void {

    this.http.get<any>(this.apiCabinet).subscribe({

      next: (data) => {
        if (!data) return;

        this.horairesCabinet = {
          lundi:     this.normaliserJourCabinet(data.lundi),
          mardi:     this.normaliserJourCabinet(data.mardi),
          mercredi:  this.normaliserJourCabinet(data.mercredi),
          jeudi:     this.normaliserJourCabinet(data.jeudi),
          vendredi:  this.normaliserJourCabinet(data.vendredi),
          samedi:    this.normaliserJourCabinet(data.samedi),
          dimanche:  this.normaliserJourCabinet(data.dimanche)
        };
      },

      error: (err) => {
        console.warn('Horaires cabinet non chargés :', err);
        this.horairesCabinet = null;
      }
    });
  }


  private normaliserJourCabinet(jour: any): JourCabinet {
    return {
      actif: !!jour?.actif,
      ouverture: jour?.ouverture || '08:00',
      fermeture: jour?.fermeture || '19:00',
      pauseDebut: jour?.pauseDebut || '',
      pauseFin: jour?.pauseFin || '',
      sansPause: !!jour?.sansPause
    };
  }


  private horairesVides(): HorairesMedecin {
    return {
      lundi: { actif: false },
      mardi: { actif: false },
      mercredi: { actif: false },
      jeudi: { actif: false },
      vendredi: { actif: false },
      samedi: { actif: false },
      dimanche: { actif: false }
    };
  }


  private horairesParDefaut(): HorairesMedecin {
    if (!this.horairesCabinet) return this.horairesVides();

    return {
      lundi: this.jourDepuisCabinet(this.horairesCabinet.lundi),
      mardi: this.jourDepuisCabinet(this.horairesCabinet.mardi),
      mercredi: this.jourDepuisCabinet(this.horairesCabinet.mercredi),
      jeudi: this.jourDepuisCabinet(this.horairesCabinet.jeudi),
      vendredi: this.jourDepuisCabinet(this.horairesCabinet.vendredi),
      samedi: this.jourDepuisCabinet(this.horairesCabinet.samedi),
      dimanche: this.jourDepuisCabinet(this.horairesCabinet.dimanche)
    };
  }


  private jourDepuisCabinet(jour: JourCabinet): HoraireJourMedecin {
    if (!jour.actif) return { actif: false };

    if (jour.sansPause || !jour.pauseDebut || !jour.pauseFin) {
      return {
        actif: true,
        matinDebut: jour.ouverture,
        matinFin: jour.fermeture
      };
    }

    return {
      actif: true,
      matinDebut: jour.ouverture,
      matinFin: jour.pauseDebut,
      apresMidiDebut: jour.pauseFin,
      apresMidiFin: jour.fermeture
    };
  }


  private normaliserHoraires(horaires: any): HorairesMedecin {
    return {
      lundi: this.normaliserHoraireJour(horaires?.lundi, 'lundi'),
      mardi: this.normaliserHoraireJour(horaires?.mardi, 'mardi'),
      mercredi: this.normaliserHoraireJour(horaires?.mercredi, 'mercredi'),
      jeudi: this.normaliserHoraireJour(horaires?.jeudi, 'jeudi'),
      vendredi: this.normaliserHoraireJour(horaires?.vendredi, 'vendredi'),
      samedi: this.normaliserHoraireJour(horaires?.samedi, 'samedi'),
      dimanche: this.normaliserHoraireJour(horaires?.dimanche, 'dimanche')
    };
  }


  private normaliserHoraireJour(
    horaire: HoraireJourMedecin | undefined,
    jour: keyof HorairesCabinet
  ): HoraireJourMedecin {
    if (!this.cabinetOuvert(jour) || !horaire?.actif) {
      return { actif: false };
    }

    const horaireCabinet = this.getCabinetJour(jour);
    if (!horaireCabinet) return { actif: false };

    const horaireParDefaut = this.jourDepuisCabinet(horaireCabinet);
    const horaireNormalise: HoraireJourMedecin = { actif: true };

    if (horaire.matinDebut && horaire.matinFin) {
      horaireNormalise.matinDebut = horaireParDefaut.matinDebut;
      horaireNormalise.matinFin = horaireParDefaut.matinFin;
    }

    if (horaire.apresMidiDebut && horaire.apresMidiFin) {
      horaireNormalise.apresMidiDebut = horaireParDefaut.apresMidiDebut;
      horaireNormalise.apresMidiFin = horaireParDefaut.apresMidiFin;
    }

    return horaireNormalise.matinDebut || horaireNormalise.apresMidiDebut
      ? horaireNormalise
      : horaireParDefaut;
  }


  // =========================================================
  // CHARGER LES MÉDECINS
  // =========================================================

  loadMedecins(): void {

    this.medecinService.getMedecins().subscribe({

      next: (data) => {

        this.medecins = data || [];
      },

      error: () => {
        this.alertService.error('Impossible de charger les médecins');
      }
    });
  }


  // =========================================================
  // SÉLECTIONNER UN MÉDECIN
  // =========================================================

  selectionnerMedecin(medecin: any): void {

    this.medecinSelectionne = medecin;
    this.afficherFiche = true;

    this.ficheNom = medecin.nom || '';
    this.fichePrenom = medecin.prenom || '';
    this.ficheSpecialite = medecin.specialite || '';
    this.ficheNumeroOrdre = medecin.numeroOrdre || '';
    this.ficheEmail = medecin.email || '';
    this.ficheTelephone = medecin.telephone || '';
    this.ficheAdresse = medecin.adresse || '';

  }


  // =========================================================
  // HELPERS HORAIRES CABINET
  // =========================================================

  getCabinetJour(jour: keyof HorairesCabinet): JourCabinet | null {

    if (!this.horairesCabinet) return null;

    return this.horairesCabinet[jour] || null;
  }


  cabinetOuvert(jour: keyof HorairesCabinet): boolean {
    const c = this.getCabinetJour(jour);
    return !!c?.actif;
  }


  getCabinetPlage(jour: keyof HorairesCabinet): string {

    const c = this.getCabinetJour(jour);

    if (!this.horairesCabinet) return 'Horaires non chargés';
    if (!c?.actif) return 'Fermé';

    if (c.sansPause || !c.pauseDebut || !c.pauseFin) {
      return `${c.ouverture} – ${c.fermeture}`;
    }

    return `${c.ouverture} – ${c.pauseDebut} et ${c.pauseFin} – ${c.fermeture}`;
  }


  getCabinetPlageSegment(
    jour: keyof HorairesCabinet,
    plage: 'matin' | 'apresMidi'
  ): string {
    const horaire = this.getCabinetJour(jour);
    if (!horaire?.actif) return 'Fermé';

    return plage === 'matin'
      ? `${horaire.ouverture} – ${horaire.pauseDebut || horaire.fermeture}`
      : `${horaire.pauseFin} – ${horaire.fermeture}`;
  }


  // =========================================================
  // HELPERS AFFICHAGE
  // =========================================================

  getInitiales(medecin: any): string {

    if (!medecin) return 'M';

    const prenom = medecin.prenom || '';
    const nom = medecin.nom || '';

    const initiales =
      (prenom.charAt(0) || '') + (nom.charAt(0) || '');

    return initiales.toUpperCase() || 'M';
  }


  getDisponibilitesTexte(medecin: any): string {
    if (!medecin?.horairesRecurrants) return 'À définir';
    if (!this.horairesCabinet) return 'Horaires non chargés';

    const groupes = new Map<string, string[]>();

    this.joursSemaine.forEach(({ key, label }) => {
      if (!this.cabinetOuvert(key) || !medecin.horairesRecurrants[key]?.actif) {
        return;
      }

      const plage = this.getDisponibiliteJour(medecin, key);
      const jours = groupes.get(plage) || [];
      jours.push(label.slice(0, 3));
      groupes.set(plage, jours);
    });

    if (groupes.size === 0) return 'Aucune disponibilité';

    return Array.from(groupes, ([plage, jours]) =>
      `${jours.join(', ')} ${plage}`
    ).join(' · ');
  }


  getDisponibiliteJour(medecin: any, jour: keyof HorairesCabinet): string {
    if (!medecin?.horairesRecurrants) return 'À définir';
    if (!this.horairesCabinet) return 'Horaires non chargés';
    if (!this.cabinetOuvert(jour)) return 'Fermé';
    const horaire = this.normaliserHoraireJour(
      medecin.horairesRecurrants[jour],
      jour
    );
    if (!horaire?.actif) return 'Non disponible';

    const plages: string[] = [];
    if (horaire.matinDebut && horaire.matinFin) {
      plages.push(`${horaire.matinDebut}–${horaire.matinFin}`);
    }
    if (horaire.apresMidiDebut && horaire.apresMidiFin) {
      plages.push(`${horaire.apresMidiDebut}–${horaire.apresMidiFin}`);
    }

    return plages.join(' et ') || this.getCabinetPlage(jour);
  }


  medecinEstDisponible(medecin: any, jour: keyof HorairesCabinet): boolean {
    return this.cabinetOuvert(jour) && !!medecin?.horairesRecurrants?.[jour]?.actif;
  }


  changerDisponibilite(jour: keyof HorairesCabinet, actif: boolean): void {
    const horaireCabinet = this.getCabinetJour(jour);
    if (!horaireCabinet) return;

    this.horairesMedecin[jour] = actif
      ? this.jourDepuisCabinet(horaireCabinet)
      : { actif: false };
  }


  cabinetAvecPause(jour: keyof HorairesCabinet): boolean {
    const horaire = this.getCabinetJour(jour);
    return !!horaire?.actif &&
      !horaire.sansPause &&
      !!horaire.pauseDebut &&
      !!horaire.pauseFin;
  }


  plageDisponible(
    jour: keyof HorairesCabinet,
    plage: 'matin' | 'apresMidi'
  ): boolean {
    const horaire = this.horairesMedecin[jour];
    return plage === 'matin'
      ? !!horaire.matinDebut && !!horaire.matinFin
      : !!horaire.apresMidiDebut && !!horaire.apresMidiFin;
  }


  changerPlageDisponibilite(
    jour: keyof HorairesCabinet,
    plage: 'matin' | 'apresMidi',
    actif: boolean
  ): void {
    const horaireCabinet = this.getCabinetJour(jour);
    if (!horaireCabinet?.actif) return;

    const horaireReference = this.jourDepuisCabinet(horaireCabinet);
    const horaire = { ...this.horairesMedecin[jour] };

    if (plage === 'matin') {
      horaire.matinDebut = actif ? horaireReference.matinDebut : undefined;
      horaire.matinFin = actif ? horaireReference.matinFin : undefined;
    } else {
      horaire.apresMidiDebut = actif
        ? horaireReference.apresMidiDebut
        : undefined;
      horaire.apresMidiFin = actif
        ? horaireReference.apresMidiFin
        : undefined;
    }

    horaire.actif = !!(
      horaire.matinDebut &&
      horaire.matinFin ||
      horaire.apresMidiDebut &&
      horaire.apresMidiFin
    );
    this.horairesMedecin[jour] = horaire;
  }


  getStatutLabel(medecin: any): string {
    if (medecin?.disponible === false) {
      return 'Indisponible';
    }
    return 'Actif';
  }


  getStatutClass(medecin: any): string {
    if (medecin?.disponible === false) {
      return 'statut-indisponible';
    }
    return 'statut-actif';
  }


  // =========================================================
  // OUVRIR FORMULAIRE AJOUT
  // =========================================================

  openAddForm(): void {

    this.isEditMode = false;
    this.selectedMedecinId = null;

    this.formNom = '';
    this.formPrenom = '';
    this.formEmail = '';
    this.formTelephone = '';
    this.formNumeroOrdre = '';
    this.formSpecialite = '';
    this.formAdresse = '';
    this.horairesMedecin = this.horairesParDefaut();

    this.showForm = true;
    this.afficherFiche = false;
  }


  // =========================================================
  // OUVRIR FORMULAIRE MODIFICATION
  // =========================================================

  openEditForm(medecin: any): void {

    this.isEditMode = true;
    this.selectedMedecinId = medecin._id;

    this.formNom = medecin.nom || '';
    this.formPrenom = medecin.prenom || '';
    this.formEmail = medecin.email || '';
    this.formTelephone = medecin.telephone || '';
    this.formNumeroOrdre = medecin.numeroOrdre || '';
    this.formSpecialite = medecin.specialite || '';
    this.formAdresse = medecin.adresse || '';
    this.horairesMedecin = medecin.horairesRecurrants
      ? this.normaliserHoraires(medecin.horairesRecurrants)
      : this.horairesParDefaut();

    this.showForm = true;
    this.afficherFiche = false;
  }


  // =========================================================
  // FERMER LA MODALE
  // =========================================================

  closeForm(): void {
    this.showForm = false;
    this.isEditMode = false;
    this.selectedMedecinId = null;
    this.isSaving = false;
  }


  // =========================================================
  // SAUVEGARDER (ajout ou modification)
  // =========================================================

  saveMedecin(): void {

    if (!this.formNom.trim()) {
      this.alertService.error('Le nom est obligatoire.');
      return;
    }

    if (!this.formPrenom.trim()) {
      this.alertService.error('Le prénom est obligatoire.');
      return;
    }

    if (!this.formEmail.trim()) {
      this.alertService.error('L\'email est obligatoire.');
      return;
    }

    if (!this.formSpecialite) {
      this.alertService.error('La spécialité est obligatoire.');
      return;
    }

    if (!this.horairesCabinet) {
      this.alertService.error(
        'Les horaires du cabinet doivent être chargés avant de choisir les disponibilités.'
      );
      return;
    }

    if (!Object.values(this.horairesMedecin).some((jour) => jour.actif)) {
      this.alertService.error('Sélectionnez au moins un jour de disponibilité.');
      return;
    }

    this.isSaving = true;

    const payload: MedecinPayload = {
      nom: this.formNom.trim(),
      prenom: this.formPrenom.trim(),
      email: this.formEmail.trim(),
      telephone: this.formTelephone.trim(),
      numeroOrdre: this.formNumeroOrdre.trim(),
      specialite: this.formSpecialite,
      adresse: this.formAdresse.trim(),
      horairesRecurrants: this.horairesMedecin
    };

    if (this.isEditMode && this.selectedMedecinId) {

      this.medecinService
        .updateMedecin(this.selectedMedecinId, payload)
        .subscribe({
          next: () => {
            this.isSaving = false;
            this.alertService.success('Médecin modifié avec succès.');
            this.loadMedecins();
            this.closeForm();
          },
          error: () => {
            this.isSaving = false;
            this.alertService.error('Erreur lors de la modification.');
          }
        });

    } else {

      this.medecinService.createMedecin(payload).subscribe({

        next: () => {
          this.isSaving = false;
          this.alertService.success('Médecin ajouté avec succès.');
          this.loadMedecins();
          this.closeForm();
        },

        error: () => {
          this.isSaving = false;
          this.alertService.error('Erreur lors de l\'ajout.');
        }
      });
    }
  }


  // =========================================================
  // SAUVEGARDER LA FICHE
  // =========================================================

  sauvegarderFiche(): void {

    if (!this.medecinSelectionne?._id) {
      this.alertService.error('Aucun médecin sélectionné.');
      return;
    }

    const medecinId = this.medecinSelectionne._id;

    if (!this.ficheNom.trim()) {
      this.alertService.error('Le nom est obligatoire.');
      return;
    }

    if (!this.fichePrenom.trim()) {
      this.alertService.error('Le prénom est obligatoire.');
      return;
    }

    const payloadMedecin = {
      nom: this.ficheNom.trim(),
      prenom: this.fichePrenom.trim(),
      specialite: this.ficheSpecialite,
      numeroOrdre: this.ficheNumeroOrdre,
      email: this.ficheEmail.trim(),
      telephone: this.ficheTelephone.trim(),
      adresse: this.ficheAdresse.trim()
    };

    this.medecinService
      .updateMedecin(medecinId, payloadMedecin)
      .subscribe({

        next: () => {
          this.alertService.success('Fiche mise à jour avec succès.');
          this.loadMedecins();
        },

        error: () => {
          this.alertService.error('Erreur lors de la mise à jour.');
        }
      });
  }


  // =========================================================
  // SUPPRIMER
  // =========================================================

  deleteMedecin(id: string): void {

    if (!confirm('Voulez-vous supprimer ce médecin ?')) return;

    this.medecinService.deleteMedecin(id).subscribe({

      next: () => {
        this.alertService.success('Médecin supprimé avec succès');
        this.loadMedecins();
      },

      error: () => {
        this.alertService.error('Erreur lors de la suppression');
      }
    });
  }


  // =========================================================
  // FERMER LA FICHE
  // =========================================================

  fermerFiche(): void {
    this.afficherFiche = false;
    this.medecinSelectionne = null;
  }
}