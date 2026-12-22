import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environnement/environnemnent';

export type CategoriePrestation = 'Consultation' | 'Examen' | 'Chirurgie' | 'Autre';
export type TypeTarif = 'Fixe' | 'Ajustable';

export interface Prestation {
  _id: string;
  id?: string;
  nom: string;
  categorie: CategoriePrestation;
  tarif: number;
  typeTarif: TypeTarif;
  ajustementMax?: number;
  actif: boolean;
  description?: string;
}

@Injectable({ providedIn: 'root' })
export class PrestationService {
  private readonly apiUrl = `${environment.apiUrl}/prestation`;

  constructor(private http: HttpClient) {}

  findAllAdmin(): Observable<Prestation[]> {
    return this.http.get<Prestation[]>(`${this.apiUrl}/admin`);
  }

  create(prestation: Partial<Prestation>): Observable<Prestation> {
    return this.http.post<Prestation>(this.apiUrl, prestation);
  }

  update(id: string, prestation: Partial<Prestation>): Observable<Prestation> {
    return this.http.patch<Prestation>(`${this.apiUrl}/${encodeURIComponent(id)}`, prestation);
  }

  desactiver(id: string): Observable<Prestation> {
    return this.http.patch<Prestation>(`${this.apiUrl}/${encodeURIComponent(id)}/desactiver`, {});
  }

  findAll(): Observable<Prestation[]> {
    return this.http.get<Prestation[]>(this.apiUrl);
  }
}
