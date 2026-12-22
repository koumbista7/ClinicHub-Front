// src/app/services/jours-feries.service.ts
import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class JoursFeriesService {
  
  // Liste des jours fériés au Sénégal pour 2024-2026
  private joursFeries: { [key: string]: string[] } = {
    '2024': [
      '2024-01-01', // Nouvel An
      '2024-04-01', // Lundi de Pâques
      '2024-04-04', // Jour de l'Indépendance
      '2024-05-01', // Fête du Travail
      '2024-05-09', // Ascension
      '2024-05-20', // Lundi de Pentecôte
      '2024-05-23', // Korité (fin du Ramadan) - date variable
      '2024-07-30', // Tabaski (Aïd el-Kebir) - date variable
      '2024-08-15', // Assomption
      '2024-08-19', // Magal de Touba - date variable
      '2024-11-01', // Toussaint
      '2024-11-15', // Gamou (Mawlid) - date variable
      '2024-12-25'  // Noël
    ],
    '2025': [
      '2025-01-01',
      '2025-04-21', // Lundi de Pâques
      '2025-04-04',
      '2025-05-01',
      '2025-05-29', // Ascension
      '2025-06-09', // Lundi de Pentecôte
      '2025-05-23', // Korité - date variable
      '2025-07-30', // Tabaski - date variable
      '2025-08-15',
      '2025-08-19', // Magal de Touba - date variable
      '2025-11-01',
      '2025-11-15', // Gamou - date variable
      '2025-12-25'
    ],
    '2026': [
      '2026-01-01',
      '2026-04-06', // Lundi de Pâques
      '2026-04-04',
      '2026-05-01',
      '2026-05-14', // Ascension
      '2026-05-25', // Lundi de Pentecôte
      '2026-05-23', // Korité - date variable
      '2026-07-30', // Tabaski - date variable
      '2026-08-15',
      '2026-08-19', // Magal de Touba - date variable
      '2026-11-01',
      '2026-11-15', // Gamou - date variable
      '2026-12-25'
    ]
  };

  // Jours fériés variables (dates islamiques approximatives)
  private joursFeriesVariables = [
    { nom: 'Korité (Fin du Ramadan)', date: '2026-05-23' },
    { nom: 'Tabaski (Aïd el-Kebir)', date: '2026-07-30' },
    { nom: 'Magal de Touba', date: '2026-08-19' },
    { nom: 'Gamou (Mawlid)', date: '2026-11-15' }
  ];

  /**
   * Vérifie si une date est un jour férié
   */
  estJourFerie(date: string): boolean {
    const annee = date.substring(0, 4);
    const jours = this.joursFeries[annee] || [];
    return jours.includes(date);
  }

  /**
   * Récupère tous les jours fériés pour une année donnée
   */
  getJoursFeries(annee: string): string[] {
    return this.joursFeries[annee] || [];
  }

  /**
   * Récupère les jours fériés avec leurs noms
   */
  getJoursFeriesAvecNoms(annee: string): { date: string; nom: string }[] {
    const jours = this.getJoursFeries(annee);
    const result: { date: string; nom: string }[] = [];
    
    // Mapper les dates aux noms des jours fériés
    const mapFerie = (date: string): string => {
      const d = new Date(date);
      const mois = d.getMonth();
      const jour = d.getDate();
      
      const feriesFixes: { [key: string]: string } = {
        '01-01': 'Nouvel An',
        '04-04': 'Indépendance du Sénégal',
        '05-01': 'Fête du Travail',
        '08-15': 'Assomption',
        '11-01': 'Toussaint',
        '12-25': 'Noël'
      };
      
      // Fériés fixes
      const key = `${String(mois + 1).padStart(2, '0')}-${String(jour).padStart(2, '0')}`;
      if (feriesFixes[key]) {
        return feriesFixes[key];
      }
      
      // Fériés variables (Pâques, Ascension, Pentecôte)
      const annee = d.getFullYear();
      const paques = this.getPaques(annee);
      
      if (date === this.formatDate(paques)) return 'Lundi de Pâques';
      if (date === this.formatDate(this.addDays(paques, 39))) return 'Ascension';
      if (date === this.formatDate(this.addDays(paques, 50))) return 'Lundi de Pentecôte';
      
      // Fériés islamiques variables
      const variable = this.joursFeriesVariables.find(v => v.date === date);
      if (variable) return variable.nom;
      
      return 'Jour férié';
    };
    
    jours.forEach(date => {
      result.push({ date, nom: mapFerie(date) });
    });
    
    return result;
  }

  /**
   * Calcule la date de Pâques pour une année donnée
   */
  private getPaques(annee: number): Date {
    const a = annee % 19;
    const b = Math.floor(annee / 100);
    const c = annee % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mois = Math.floor((h + l - 7 * m + 114) / 31);
    const jour = ((h + l - 7 * m + 114) % 31) + 1;
    
    return new Date(annee, mois - 1, jour);
  }

  private addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  }

  private formatDate(date: Date): string {
    const annee = date.getFullYear();
    const mois = String(date.getMonth() + 1).padStart(2, '0');
    const jour = String(date.getDate()).padStart(2, '0');
    return `${annee}-${mois}-${jour}`;
  }
}