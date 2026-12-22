// src/app/services/rendez-vous.service.ts

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { MotifConsultation } from '../models/motif-consultation.enum';


@Injectable({
  providedIn: 'root'
})
export class RendezVousService {

  private apiUrl = 'http://localhost:3000/api';

  constructor(private http: HttpClient) {}


  // =========================================================
  // RENDEZ-VOUS
  // =========================================================

  /**
   * Récupérer tous les rendez-vous
   *
   * GET /api/rendez-vous
   */
  getAll(): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.apiUrl}/rendez-vous`
    );
  }


  /**
   * Récupérer les rendez-vous d'une date
   *
   * GET /api/rendez-vous/date/:date
   */
  findByDate(date: string): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.apiUrl}/rendez-vous/date/${date}`
    );
  }


  /**
   * Récupérer les rendez-vous d'un patient
   *
   * GET /api/rendez-vous/patient/:patientId
   */
  findByPatient(patientId: string): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.apiUrl}/rendez-vous/patient/${patientId}`
    );
  }


  /**
   * Récupérer les rendez-vous À VENIR d'un patient
   * (date future/aujourd'hui, hors ANNULE et EFFECTUE)
   *
   * GET /api/rendez-vous/patient/:patientId/a-venir
   */
  findAVenirByPatient(patientId: string): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.apiUrl}/rendez-vous/patient/${patientId}/a-venir`
    );
  }


  /**
   * Récupérer l'HISTORIQUE des rendez-vous d'un patient
   * (date passée, ou statut ANNULE/EFFECTUE)
   *
   * GET /api/rendez-vous/patient/:patientId/historique
   */
  findHistoriqueByPatient(patientId: string): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.apiUrl}/rendez-vous/patient/${patientId}/historique`
    );
  }


  /**
   * Récupérer les rendez-vous d'un médecin
   *
   * GET /api/rendez-vous/medecin/:medecinId
   */
  findByMedecin(medecinId: string): Observable<any[]> {
    if (!medecinId) {
      throw new Error('ID médecin manquant');
    }

    return this.http.get<any[]>(
      `${this.apiUrl}/rendez-vous/medecin/${encodeURIComponent(medecinId)}`
    );
  }


  /**
   * Récupérer un rendez-vous par ID
   *
   * GET /api/rendez-vous/:id
   */
  findOne(id: string): Observable<any> {
    return this.http.get<any>(
      `${this.apiUrl}/rendez-vous/${id}`
    );
  }

  create(data: {
    patient: string;
    medecin: string;
    specialite: string;
    date: string;
    heure: string;
    motif: MotifConsultation | string;
    motifDetails?: string;
    reservePar?: string;
    reserveParNom?: string;
    reserveParPrenom?: string;
    statut: string;
  }): Observable<any> {
    return this.http.post<any>(
      `${this.apiUrl}/rendez-vous`,
      data
    );
  }


  /**
   * Modifier un rendez-vous (mise à jour partielle)
   *
   * PATCH /api/rendez-vous/:id
   */
  update(
    id: string,
    data: Partial<any>
  ): Observable<any> {
    return this.http.patch<any>(
      `${this.apiUrl}/rendez-vous/${id}`,
      data
    );
  }
findCreneauxPris(medecinId: string) {
  return this.http.get<{ date: string; heure: string }[]>(
    `${this.apiUrl}/rendez-vous/medecin/${medecinId}/creneaux-pris`
  );
}

  /**
   * Modifier le statut d'un rendez-vous
   *
   * PATCH /api/rendez-vous/:id/statut
   */
  updateStatut(
    id: string,
    statut: string
  ): Observable<any> {
    return this.http.patch<any>(
      `${this.apiUrl}/rendez-vous/${id}/statut`,
      { statut }
    );
  }


  /**
   * Annuler un rendez-vous
   *
   * PATCH /api/rendez-vous/:id/annuler
   */
  cancel(id: string): Observable<any> {
    return this.http.patch<any>(
      `${this.apiUrl}/rendez-vous/${id}/annuler`,
      {}
    );
  }


  /**
   * Supprimer un rendez-vous
   *
   * DELETE /api/rendez-vous/:id
   */
  delete(id: string): Observable<any> {
    return this.http.delete<any>(
      `${this.apiUrl}/rendez-vous/${id}`
    );
  }


  // =========================================================
  // MOTIFS DE CONSULTATION (ENUM)
  // =========================================================

  /**
   * Récupérer la liste des motifs de consultation
   * (utilisée pour alimenter les <select>)
   */
  getMotifsConsultation(): string[] {
    return Object.values(MotifConsultation);
  }
}