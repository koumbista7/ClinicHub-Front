import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class BlocageService {

  private apiUrl = 'http://localhost:3000/api/blocages';

  constructor(private http: HttpClient) {}

  create(data: {
    medecin: string;
    date: string;
    heureDebut: string;
    heureFin: string;
    motif?: string;
  }): Observable<any> {
    return this.http.post<any>(this.apiUrl, data);
  }

  findByMedecinAndDate(
    medecinId: string,
    date: string
  ): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.apiUrl}/medecin/${medecinId}`,
      { params: { date } }
    );
  }

  delete(id: string): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${id}`);
  }
}