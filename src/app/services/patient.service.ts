// src/app/services/patient.service.ts

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Patient {
  _id?: string;

  nom?: string;
  prenom?: string;
  email?: string;
  telephone?: string;

  // Selon ton backend
  authId?: string;
  userId?: string;

  [key: string]: any;
}

@Injectable({
  providedIn: 'root'
})
export class PatientService {

  private apiUrl = 'http://localhost:3000/api/patient';

  constructor(
    private http: HttpClient
  ) {}

  // =========================================================
  // RÉCUPÉRER TOUS LES PATIENTS
  // =========================================================

  getPatients(): Observable<Patient[]> {
    return this.http.get<Patient[]>(this.apiUrl);
  }

  // =========================================================
  // RÉCUPÉRER UN PATIENT PAR SON ID
  // =========================================================

  getPatient(id: string): Observable<Patient> {
    return this.http.get<Patient>(`${this.apiUrl}/${id}`);
  }

  // =========================================================
  // CRÉER UN PATIENT
  // =========================================================

  createPatient(data: Patient): Observable<Patient> {
    return this.http.post<Patient>(this.apiUrl, data);
  }

  // =========================================================
  // MODIFIER UN PATIENT
  // =========================================================

  updatePatient(
    id: string,
    data: Partial<Patient>
  ): Observable<Patient> {
    return this.http.patch<Patient>(
      `${this.apiUrl}/${id}`,
      data
    );
  }

  // =========================================================
  // SUPPRIMER UN PATIENT
  // =========================================================

  deletePatient(id: string): Observable<any> {
    return this.http.delete(
      `${this.apiUrl}/${id}`
    );
  }

  // =========================================================
  // TROUVER LE PATIENT CORRESPONDANT À L'UTILISATEUR
  // =========================================================

  trouverPatientUtilisateur(
    userId: string,
    email?: string
  ): Observable<Patient[]> {
    return this.getPatients();
  }
}