import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';


@Injectable({
  providedIn: 'root'
})
export class ConsultationService {

  private apiUrl =
    'http://localhost:3000/api/consultations';


  constructor(
    private http: HttpClient
  ) {}


  // ==========================================
  // CRÉER
  // ==========================================

  create(data: any): Observable<any> {
    return this.http.post(
      this.apiUrl,
      data
    );
  }


  // ==========================================
  // TOUTES
  // ==========================================

  findAll(): Observable<any[]> {
    return this.http.get<any[]>(
      this.apiUrl
    );
  }


  // ==========================================
  // ALIAS getAll (pour compatibilité)
  // ==========================================

  getAll(): Observable<any[]> {
    return this.http.get<any[]>(
      this.apiUrl
    );
  }


  // ==========================================
  // PATIENT
  // ==========================================

  findByPatient(
    patientId: string
  ): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.apiUrl}/patient/${patientId}`
    );
  }


  // ==========================================
  // MÉDECIN
  // ==========================================

  findByMedecin(
    medecinId: string
  ): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.apiUrl}/medecin/${medecinId}`
    );
  }


  // ==========================================
  // UNE CONSULTATION
  // ==========================================

  findOne(
    id: string
  ): Observable<any> {
    return this.http.get(
      `${this.apiUrl}/${id}`
    );
  }


  // ==========================================
  // MODIFIER
  // ==========================================

  update(
    id: string,
    data: any
  ): Observable<any> {
    return this.http.patch(
      `${this.apiUrl}/${id}`,
      data
    );
  }


  // ==========================================
  // CLÔTURER
  // ==========================================

  cloturer(
    id: string
  ): Observable<any> {
    return this.http.patch(
      `${this.apiUrl}/${id}/cloturer`,
      {}
    );
  }


  // ==========================================
  // SUPPRIMER
  // ==========================================

  delete(
    id: string
  ): Observable<any> {
    return this.http.delete(
      `${this.apiUrl}/${id}`
    );
  }
}