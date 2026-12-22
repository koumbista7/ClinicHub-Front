import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface HoraireJourMedecin {
  actif: boolean;
  matinDebut?: string;
  matinFin?: string;
  apresMidiDebut?: string;
  apresMidiFin?: string;
}

export interface HorairesMedecin {
  lundi: HoraireJourMedecin;
  mardi: HoraireJourMedecin;
  mercredi: HoraireJourMedecin;
  jeudi: HoraireJourMedecin;
  vendredi: HoraireJourMedecin;
  samedi: HoraireJourMedecin;
  dimanche: HoraireJourMedecin;
}

export interface MedecinPayload {
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  numeroOrdre: string;
  specialite: string;
  adresse: string;
  horairesRecurrants?: HorairesMedecin;
}

@Injectable({
  providedIn: 'root'
})
export class MedecinService {

  private apiUrl = 'http://localhost:3000/api/medecins';

  constructor(
    private http: HttpClient
  ) {}

  // =========================================================
  // RÉCUPÉRER TOUS LES MÉDECINS
  // =========================================================

  getMedecins(): Observable<any[]> {

    return this.http.get<any[]>(
      this.apiUrl
    );
  }


  // =========================================================
  // RÉCUPÉRER UN MÉDECIN PAR ID
  // =========================================================

  getMedecin(id: string): Observable<any> {

    return this.http.get<any>(
      `${this.apiUrl}/${id}`
    );
  }


  // =========================================================
  // CRÉER UN MÉDECIN
  // =========================================================

  createMedecin(data: MedecinPayload): Observable<any> {

    return this.http.post<any>(
      this.apiUrl,
      data
    );
  }


  // =========================================================
  // MODIFIER UN MÉDECIN
  // =========================================================

  updateMedecin(
    id: string,
    data: Partial<MedecinPayload>
  ): Observable<any> {

    return this.http.patch<any>(
      `${this.apiUrl}/${id}`,
      data
    );
  }


  // =========================================================
  // SUPPRIMER UN MÉDECIN
  // =========================================================

  deleteMedecin(
    id: string
  ): Observable<any> {

    return this.http.delete<any>(
      `${this.apiUrl}/${id}`
    );
  }

}