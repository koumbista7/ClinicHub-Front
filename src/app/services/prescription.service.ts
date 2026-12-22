import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class PrescriptionService {

  private apiUrl = 'http://localhost:3000/api/prescription';

  constructor(
    private http: HttpClient
  ) {}

  // =====================================================
  // CREER UNE ORDONNANCE
  // =====================================================

  create(data: any): Observable<any> {

    return this.http.post<any>(
      this.apiUrl,
      data
    );

  }


findByConsultation(
  consultationId: string
): Observable<any[]> {

  return this.http.get<any[]>(
    `${this.apiUrl}/consultation/${consultationId}`
  );

}

  // =====================================================
  // RECUPERER LES ORDONNANCES D'UN PATIENT
  // =====================================================

  findByPatient(
    patientId: string
  ): Observable<any[]> {

    return this.http.get<any[]>(
      `${this.apiUrl}/patient/${patientId}`
    );

  }

  // =====================================================
  // RECUPERER UNE ORDONNANCE
  // =====================================================

  findOne(
    id: string
  ): Observable<any> {

    return this.http.get<any>(
      `${this.apiUrl}/${id}`
    );

  }

  // =====================================================
  // SUPPRIMER UNE ORDONNANCE
  // =====================================================

  delete(
    id: string
  ): Observable<any> {

    return this.http.delete<any>(
      `${this.apiUrl}/${id}`
    );

  }

  // =====================================================
  // TELECHARGER PDF
  // =====================================================

  downloadPDF(
    id: string
  ): Observable<Blob> {

    return this.http.get(
      `${this.apiUrl}/${id}/pdf`,
      {
        responseType: 'blob'
      }
    );

  }

}