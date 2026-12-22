// src/app/models/planning.model.ts
export interface Exception {
  dateDebut: string;
  dateFin: string;
  motif: string;
}

export interface RendezVous {
  id: string;
  patientNom: string;
  patientPrenom: string;
  date: string;
  heure: string;
  duree: number;
  type: string;
  statut: 'confirmé' | 'nouveau' | 'annulé' | 'effectué';
  motif?: string;
  diagnostic?: string;
  traitement?: string;
  compteRendu?: string;
}

export interface PlanningMedecin {
  exceptions: Exception[];
  rendezVous: RendezVous[];
  dureeCreneaux: number;
}