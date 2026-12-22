// src/app/horaires-cabinet/horaires-cabinet.ts

import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AlertService } from '../services/alert.service';
import { JoursFeriesService } from '../services/jour-feries.service';



// =========================================================
// INTERFACES
// =========================================================

interface JourOuverture {
  actif: boolean;
  ouverture: string;
  fermeture: string;
  pauseDebut: string;
  pauseFin: string;
  sansPause: boolean;
}


interface FermetureExceptionnelle {
  date: string;
  motif: string;
  actif?: boolean;
}


@Component({
  selector: 'app-horaires-cabinet',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './horaires-cabinet.html',
  styleUrls: ['./horaires-cabinet.css']
})
export class HorairesCabinet implements OnInit {


  // =========================================================
  // API
  // =========================================================

  private api = 'http://localhost:3000/api/horaires-cabinet';


  // =========================================================
  // ÉTAT
  // =========================================================

  isSaving = false;


  // =========================================================
  // HORAIRES HEBDOMADAIRES
  // =========================================================

  lundi:    JourOuverture = this.jourParDefaut('08:00', '19:00');
  mardi:    JourOuverture = this.jourParDefaut('08:00', '19:00');
  mercredi: JourOuverture = this.jourParDefaut('08:00', '19:00');
  jeudi:    JourOuverture = this.jourParDefaut('08:00', '19:00');
  vendredi: JourOuverture = this.jourParDefaut('08:00', '19:00');
  samedi:   JourOuverture = this.jourParDefaut('09:00', '14:00');
  dimanche: JourOuverture = this.jourFerme();


  // =========================================================
  // FERMETURES EXCEPTIONNELLES
  // =========================================================

  fermeturesExceptionnelles: FermetureExceptionnelle[] = [];


  // =========================================================
  // JOURS FÉRIÉS (calculés automatiquement)
  // =========================================================

  joursFeries: { date: string; nom: string; actif: boolean }[] = [];


  // =========================================================
  // CONSTRUCTEUR
  // =========================================================

  constructor(
    private http: HttpClient,
    private alertService: AlertService,
    private joursFeriesService: JoursFeriesService
  ) {}


  // =========================================================
  // INIT
  // =========================================================

  ngOnInit(): void {

    // ✅ Générer la liste des jours fériés
    this.genererJoursFeries();

    // Charger les horaires depuis le backend
    this.chargerHoraires();
  }


  // =========================================================
  // GÉNÉRER LES JOURS FÉRIÉS (année actuelle + suivante)
  // =========================================================

  private genererJoursFeries(): void {

    const anneeActuelle = new Date().getFullYear();
    const anneeSuivante = anneeActuelle + 1;

    const feriesActuels =
      this.joursFeriesService.getJoursFeriesAvecNoms(String(anneeActuelle));

    const feriesSuivants =
      this.joursFeriesService.getJoursFeriesAvecNoms(String(anneeSuivante));

    const tousLesFeries = [...feriesActuels, ...feriesSuivants];

    this.joursFeries = tousLesFeries.map(f => ({
      date: f.date,
      nom: f.nom,
      actif: false
    }));
  }


  // =========================================================
  // DÉFAUTS
  // =========================================================

  private jourParDefaut(
    ouverture: string,
    fermeture: string,
    sansPause = false
  ): JourOuverture {
    return {
      actif: true,
      ouverture,
      fermeture,
      pauseDebut: '12:00',
      pauseFin: '13:00',
      sansPause
    };
  }


  private jourFerme(): JourOuverture {
    return {
      actif: false,
      ouverture: '',
      fermeture: '',
      pauseDebut: '',
      pauseFin: '',
      sansPause: false
    };
  }


  // =========================================================
  // CHARGER LES HORAIRES
  // =========================================================

  chargerHoraires(): void {

    this.http.get<any>(this.api).subscribe({

      next: (data) => {

        if (!data) return;

        this.lundi    = this.normaliserJour(data.lundi);
        this.mardi    = this.normaliserJour(data.mardi);
        this.mercredi = this.normaliserJour(data.mercredi);
        this.jeudi    = this.normaliserJour(data.jeudi);
        this.vendredi = this.normaliserJour(data.vendredi);
        this.samedi   = this.normaliserJour(data.samedi);
        this.dimanche = this.normaliserJour(data.dimanche);

        // ✅ Charger les fermetures exceptionnelles enregistrées
        const fermeturesEnregistrees: FermetureExceptionnelle[] =
          Array.isArray(data.fermeturesExceptionnelles)
            ? data.fermeturesExceptionnelles
            : [];

        // ✅ Marquer les jours fériés déjà enregistrés comme actifs
        this.joursFeries.forEach(jf => {
          jf.actif = fermeturesEnregistrees.some(
            f => f.date === jf.date
          );
        });

        // ✅ Garder les fermetures qui ne sont PAS des jours fériés
        // (ajoutées manuellement)
        const datesFeries = this.joursFeries.map(jf => jf.date);

        this.fermeturesExceptionnelles = fermeturesEnregistrees.filter(
          f => !datesFeries.includes(f.date)
        );
      },

      error: (err) => {
        console.error('Erreur chargement horaires :', err);
      }
    });
  }


  private normaliserJour(jour: any): JourOuverture {

    if (!jour) return this.jourFerme();

    return {
      actif: !!jour.actif,
      ouverture: jour.ouverture || '',
      fermeture: jour.fermeture || '',
      pauseDebut: jour.pauseDebut || '',
      pauseFin: jour.pauseFin || '',
      sansPause: !!jour.sansPause
    };
  }


  // =========================================================
  // ENREGISTRER
  // =========================================================

  enregistrer(): void {

    this.isSaving = true;

    // ✅ Construire la liste finale des fermetures :
    //    1. Jours fériés actifs
    //    2. Fermetures manuelles
    const fermeturesActives: FermetureExceptionnelle[] = [];

    // Jours fériés cochés
    this.joursFeries.forEach(jf => {
      if (jf.actif) {
        fermeturesActives.push({
          date: jf.date,
          motif: jf.nom
        });
      }
    });

    // Fermetures manuelles
    this.fermeturesExceptionnelles.forEach(f => {
      if (f.date) {
        fermeturesActives.push({
          date: f.date,
          motif: f.motif || 'Fermeture exceptionnelle'
        });
      }
    });

    const payload = {
      lundi: this.lundi,
      mardi: this.mardi,
      mercredi: this.mercredi,
      jeudi: this.jeudi,
      vendredi: this.vendredi,
      samedi: this.samedi,
      dimanche: this.dimanche,
      fermeturesExceptionnelles: fermeturesActives
    };

    this.http.patch(this.api, payload).subscribe({

      next: () => {
        this.isSaving = false;
        this.alertService.success('Horaires enregistrés avec succès.');
      },

      error: (err) => {
        this.isSaving = false;
        console.error('Erreur enregistrement horaires :', err);
        this.alertService.error(
          'Erreur lors de l\'enregistrement des horaires.'
        );
      }
    });
  }


  // =========================================================
  // TOGGLE JOUR FÉRIÉ
  // =========================================================

  toggleJourFerie(index: number): void {
    if (index >= 0 && index < this.joursFeries.length) {
      this.joursFeries[index].actif = !this.joursFeries[index].actif;
    }
  }


  // =========================================================
  // FERMETURES EXCEPTIONNELLES (manuelles)
  // =========================================================

  ajouterFermeture(): void {

    this.fermeturesExceptionnelles.push({
      date: '',
      motif: ''
    });
  }


  supprimerFermeture(index: number): void {

    if (index >= 0 && index < this.fermeturesExceptionnelles.length) {
      this.fermeturesExceptionnelles.splice(index, 1);
    }
  }


  // =========================================================
  // HELPERS AFFICHAGE
  // =========================================================

  formatDateFermeture(dateStr: string): string {

    if (!dateStr) return '';

    const date = new Date(dateStr + 'T00:00:00');

    if (isNaN(date.getTime())) return dateStr;

    const mois = [
      'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
      'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
    ];

    return `${date.getDate()} ${mois[date.getMonth()]}`;
  }


  // ✅ Formate une date en "1er novembre — Toussaint"
  formatJourFerie(jf: { date: string; nom: string }): string {

    if (!jf.date) return jf.nom;

    const date = new Date(jf.date + 'T00:00:00');
    if (isNaN(date.getTime())) return jf.nom;

    const mois = [
      'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
      'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
    ];

    const jour = date.getDate();
    const moisStr = mois[date.getMonth()];

    return `${jour} ${moisStr} — ${jf.nom}`;
  }
}