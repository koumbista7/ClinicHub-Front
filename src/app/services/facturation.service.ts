import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map, Observable, of } from 'rxjs';
import { environment } from '../../environnement/environnemnent';

export type FactureStatut = 'Payée' | 'En attente';

export interface Facture {
  id?: string;
  _id?: string;
  patientId?: string;
  patientNom?: string;
  medecinNom?: string;
  encaissePar?: string;
  code: string;
  date: string;
  libelle: string;
  montant: number;
  statut: FactureStatut;
  reference?: string;
  modePaiement?: string;
  updatedAt?: string;
  datePaiement?: string;
  pdfUrl?: string;
  prestations?: LignePrestationFacture[];
  sousTotal?: number;
  remise?: number;
}

export interface LignePrestationFacture {
  prestationId: string;
  libelle: string;
  montant: number;
  medecinNom?: string;
}

export interface NouvelleFacturePayload {
  patientId: string;
  patientNom: string;
  prestations: LignePrestationFacture[];
  sousTotal: number;
  remise: number;
  total: number;
  modePaiement: 'Espèces' | 'Mobile Money' | 'Carte';
  statut: 'En attente' | 'Payée';
  commentaire?: string;
}

@Injectable({ providedIn: 'root' })
export class FactureService {
  private readonly apiUrl = `${environment.apiUrl}/facturation`;

  constructor(private http: HttpClient) {}

  getToutesFactures(): Observable<Facture[]> {
    return this.http.get<any>(this.apiUrl).pipe(map((response) => this.normalizeList(response)));
  }

  getFacturesPatient(patientId: string): Observable<Facture[]> {
    if (!patientId) return of([]);
    return this.http
      .get<any>(`${this.apiUrl}/patient/${encodeURIComponent(patientId)}`)
      .pipe(map((response) => this.normalizeList(response)));
  }

  encaisserFacture(
    facture: Facture,
    modePaiement = facture.modePaiement || 'Espèces'
  ): Observable<Facture> {
    const id = facture._id || facture.id;
    if (!id) throw new Error('La facture ne possède pas d’identifiant.');

    return this.http.post<any>(
      `${this.apiUrl}/factures/${encodeURIComponent(id)}/payer`,
      {
        modePaiement
      }
    ).pipe(map((response) => this.normalizeFacture(response)));
  }

  private normalizeList(response: any): Facture[] {
    const values = Array.isArray(response)
      ? response
      : response?.factures || response?.data || response?.items || [];
    return values.map((value: any) => this.normalizeFacture(value));
  }

  private normalizeFacture(value: any): Facture {
    const id = String(value?._id || value?.id || '');
    const code = String(value?.code || '');
    const reference = String(value?.reference || code || id);
    const date = value?.dateFacture || value?.date || value?.createdAt || '';
    const amount = Number(value?.montant || 0);
    const modePaiement = this.getFirstDefined(
      value?.modePaiement,
      value?.mode_paiement,
      value?.paymentMethod,
      value?.payment_method,
      value?.paiement?.mode,
      value?.paiement?.method,
      value?.payment?.mode,
      value?.payment?.method
    );
    const datePaiement = this.getFirstDefined(
      value?.datePaiement,
      value?.date_paiement,
      value?.paidAt,
      value?.payeLe,
      value?.paiement?.datePaiement,
      value?.paiement?.date_paiement,
      value?.payment?.date,
      value?.payment?.paidAt
    );
    const encaissePar = this.getNomUtilisateur(
      this.getFirstDefined(
        value?.encaissePar,
        value?.encaisse_par,
        value?.encaisseur,
        value?.payePar,
        value?.payer,
        value?.paiement?.encaissePar,
        value?.paiement?.encaisse_par,
        value?.payment?.user,
        value?.payment?.payer,
        value?.createdBy
      )
    );

    return {
      id,
      _id: id,
      patientId: String(value?.patientId || ''),
      patientNom: value?.patientNom || value?.patient?.nom || '',
      medecinNom: value?.medecinNom || value?.medecin?.nom || value?.prestation?.medecinNom || value?.prestations?.[0]?.medecinNom || '',
      encaissePar,
      code: code || `FACTURE #${reference || 'N/A'}`,
      date,
      libelle: value?.libelle || value?.description || 'Facture',
      montant: Number.isFinite(amount) ? amount : 0,
      statut: ['payee', 'payée', 'paid'].includes(String(value?.statut || '').trim().toLowerCase()) ? 'Payée' : 'En attente',
      reference,
      modePaiement,
      updatedAt: value?.updatedAt,
      datePaiement,
      prestations: value?.prestations,
      sousTotal: value?.sousTotal,
      remise: value?.remise,
      pdfUrl: value?.pdfUrl
    };
  }

  private getFirstDefined(...values: any[]): any {
    for (const value of values) {
      if (value !== undefined && value !== null && value !== '') {
        return value;
      }
    }
    return undefined;
  }

  private getNomUtilisateur(value: any): string {
    if (!value) return '';
    if (typeof value === 'string') return value.trim();
    if (typeof value === 'object') {
      const prenom = value?.prenom || value?.firstName || value?.givenName || '';
      const nom = value?.nom || value?.lastName || value?.familyName || '';
      const displayName = value?.name || value?.fullName || value?.displayName || '';
      if (displayName) return displayName.trim();
      return `${prenom} ${nom}`.trim();
    }
    return String(value).trim();
  }

  creerFactureManuelle(payload: NouvelleFacturePayload): Observable<Facture> {
    return this.http
      .post<any>(`${this.apiUrl}/creer-manuelle`, payload)
      .pipe(map((response) => this.normalizeFacture(response)));
  }
}