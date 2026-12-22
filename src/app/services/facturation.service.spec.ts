import { describe, expect, it } from 'vitest';
import { FactureService } from './facturation.service';

describe('FactureService', () => {
  it('should use real payment values from snake_case and nested payloads instead of fallback placeholders', () => {
    const service = new FactureService({} as any);

    const facture = (service as any).normalizeFacture({
      _id: 'facture-123',
      code: 'FAC-001',
      montant: 1500,
      statut: 'payee',
      mode_paiement: 'Carte',
      date_paiement: '2026-11-14T12:30:00Z',
      encaisse_par: { prenom: 'Marie', nom: 'Martin' },
      patientNom: 'Jean Dupont'
    });

    expect(facture.modePaiement).toBe('Carte');
    expect(facture.datePaiement).toBe('2026-11-14T12:30:00Z');
    expect(facture.encaissePar).toBe('Marie Martin');
  });
});
