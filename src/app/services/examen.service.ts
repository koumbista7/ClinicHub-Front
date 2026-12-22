// src/app/services/examen.service.ts

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';


// =========================================================
// DTO
// =========================================================

export interface CreateExamenDto {
  consultation: string;
  patient: string;
  medecin: string;
  type: string;
  examen: string;
  priorite: string;
  laboratoire?: string;
  contexteClinique?: string;
  statut?: string;
}


// =========================================================
// MODÈLE
// =========================================================

export interface Examen {
  _id: string;
  consultation: any;
  patient: any;
  medecin: any;
  type: string;
  examen: string;
  priorite: string;
  statut: string;
  laboratoire?: string;
  contexteClinique?: string;
  dateResultat?: string;
  resultat?: string;
  createdAt?: string;
  updatedAt?: string;
}


// =========================================================
// SERVICE
// =========================================================

@Injectable({
  providedIn: 'root'
})
export class ExamenService {

  // ✅ CORRIGÉ : "examens" au pluriel (comme le backend)
  private api = 'http://localhost:3000/api/examens';

  constructor(private http: HttpClient) {}


  // =========================================================
  // CRÉER UN EXAMEN
  // POST /api/examens
  // =========================================================

  create(payload: CreateExamenDto): Observable<Examen> {
    return this.http.post<Examen>(this.api, payload);
  }


  // =========================================================
  // DEMANDES PAR PATIENT
  // GET /api/examens/patient/:patientId
  // =========================================================

  getDemandes(patientId: string): Observable<Examen[]> {
    return this.http.get<Examen[]>(
      `${this.api}/patient/${patientId}`
    );
  }


  // =========================================================
  // EXAMENS PAR CONSULTATION
  // GET /api/examens/consultation/:consultationId
  // =========================================================

  findByConsultation(consultationId: string): Observable<Examen[]> {
    return this.http.get<Examen[]>(
      `${this.api}/consultation/${consultationId}`
    );
  }


  // =========================================================
  // TOUS LES EXAMENS
  // GET /api/examens
  // =========================================================

  getAll(): Observable<Examen[]> {
    return this.http.get<Examen[]>(this.api);
  }


  // =========================================================
  // DÉTAIL D'UN EXAMEN
  // GET /api/examens/:id
  // =========================================================

  findOne(id: string): Observable<Examen> {
    return this.http.get<Examen>(`${this.api}/${id}`);
  }


  // =========================================================
  // METTRE À JOUR
  // PATCH /api/examens/:id
  // =========================================================

  update(id: string, payload: Partial<Examen>): Observable<Examen> {
    return this.http.patch<Examen>(`${this.api}/${id}`, payload);
  }


  // =========================================================
  // CHANGER LE STATUT
  // PATCH /api/examens/:id/statut
  // =========================================================

  updateStatut(id: string, statut: string): Observable<Examen> {
    return this.http.patch<Examen>(
      `${this.api}/${id}/statut`,
      { statut }
    );
  }


  // =========================================================
  // SUPPRIMER
  // DELETE /api/examens/:id
  // =========================================================

  delete(id: string): Observable<any> {
    return this.http.delete(`${this.api}/${id}`);
  }
  // src/app/services/examen.service.ts

// =========================================================
// DEMANDES PAR MÉDECIN
// =========================================================

getDemandesParMedecin(medecinId: string): Observable<Examen[]> {
  return this.http.get<Examen[]>(
    `${this.api}/medecin/${medecinId}`
  );
}
}