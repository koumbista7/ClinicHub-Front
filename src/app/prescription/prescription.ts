// src/app/prescription/prescription.ts

import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertService } from '../services/alert.service';


interface Medicament {
  nom: string;
  posologie: string;
  duree: string;
  quantite: string;
}


interface PrescriptionData {
  _id: string;
  patient: any;
  consultation: any;
  medicaments: Medicament[];
  statut: string;
  archive: boolean;
  createdAt?: string;
  updatedAt?: string;
}


interface ExamenData {
  _id: string;
  patient: any;
  examen: string;
  type: string;
  priorite: string;
  statut: string;
  createdAt?: string;
  updatedAt?: string;
  dateResultat?: string;
}


@Component({
  selector: 'app-prescription',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './prescription.html',
  styleUrls: ['./prescription.css']
})
export class Prescription implements OnInit {


  // =====================================================
  // API
  // =====================================================

  private api = 'http://localhost:3000/api/prescription';
  private apiExamen = 'http://localhost:3000/api/examens';


  // =====================================================
  // ONGLET ACTIF
  // =====================================================

  ongletActif: 'prescriptions' | 'examens' = 'prescriptions';


  // =====================================================
  // PATIENT
  // =====================================================

  patientId = '';
  patient: any = null;


  // =====================================================
  // CONSULTATION
  // =====================================================

  consultationId = '';


  // =====================================================
  // FORMULAIRE
  // =====================================================

  medicaments: Medicament[] = [];
  statut = 'BROUILLON';


  // =====================================================
  // ✅ MODALE FORMULAIRE
  // =====================================================

  showFormModal = false;
  modeForm: 'nouvelle' | 'renouveler' = 'nouvelle';


  // =====================================================
  // ÉTAT DE L'ORDONNANCE
  // =====================================================

  ordonnanceEnregistree = false;
  ordonnanceId = '';
  isSaving = false;


  // =====================================================
  // ORDONNANCES
  // =====================================================

  prescriptions: PrescriptionData[] = [];
  selectedPrescription: PrescriptionData | null = null;
  anciennesOrdonnances: PrescriptionData[] = [];


  // =====================================================
  // EXAMENS
  // =====================================================

  demandesExamens: ExamenData[] = [];


  // =====================================================
  // CONSTRUCTEUR
  // =====================================================

  constructor(
    private http: HttpClient,
    private route: ActivatedRoute,
    private router: Router,
    private alertService: AlertService
  ) {}


  // =====================================================
  // INITIALISATION
  // =====================================================

  ngOnInit(): void {

    this.consultationId =
      this.route.snapshot.paramMap.get('consultationId') || '';

    this.patientId =
      localStorage.getItem('patientId') || '';

    console.log('CONSULTATION ID :', this.consultationId);
    console.log('PATIENT ID :', this.patientId);

    if (!this.patientId) {
      this.alertService.error('Patient introuvable.');
      return;
    }

    // Charger historique ordonnances
    this.chargerHistorique();

    // Charger demandes d'examens
    this.chargerExamens();
  }


  // =====================================================
  // CHANGER ONGLET
  // =====================================================

  changerOnglet(onglet: 'prescriptions' | 'examens'): void {
    this.ongletActif = onglet;
  }


  // =====================================================
  // ✅ OUVRIR NOUVELLE ORDONNANCE (modale)
  // =====================================================

  ouvrirNouvelleOrdonnance(): void {

    this.modeForm = 'nouvelle';
    this.medicaments = [
      { nom: '', posologie: '', duree: '', quantite: '' }
    ];
    this.ordonnanceEnregistree = false;
    this.ordonnanceId = '';
    this.statut = 'BROUILLON';

    this.showFormModal = true;
  }


  // =====================================================
  // ✅ RENOUVELER ORDONNANCE (modale pré-remplie)
  // =====================================================

  renouvelerOrdonnance(ordonnance: PrescriptionData): void {

    if (!ordonnance?.medicaments?.length) {
      this.alertService.error('Aucun médicament à renouveler.');
      return;
    }

    this.modeForm = 'renouveler';

    // Cloner les médicaments
    this.medicaments = ordonnance.medicaments.map(m => ({
      nom: m.nom || '',
      posologie: m.posologie || '',
      duree: m.duree || '',
      quantite: m.quantite || ''
    }));

    this.ordonnanceEnregistree = false;
    this.ordonnanceId = '';
    this.statut = 'BROUILLON';

    this.showFormModal = true;

    this.alertService.info(
      'Médicaments pré-remplis. Vérifiez et enregistrez.'
    );
  }


  // =====================================================
  // ✅ FERMER LA MODALE
  // =====================================================

  fermerFormModal(): void {
    this.showFormModal = false;
    this.medicaments = [];
    this.ordonnanceEnregistree = false;
    this.ordonnanceId = '';
  }


  // =====================================================
  // AJOUTER MÉDICAMENT
  // =====================================================

  ajouterMedicament(): void {
    this.medicaments.push({
      nom: '',
      posologie: '',
      duree: '',
      quantite: ''
    });
  }


  // =====================================================
  // SUPPRIMER MÉDICAMENT
  // =====================================================

  supprimerMedicament(index: number): void {
    if (index >= 0 && index < this.medicaments.length) {
      this.medicaments.splice(index, 1);
    }
  }


  // =====================================================
  // ✅ ENREGISTRER ORDONNANCE
  // =====================================================

  enregistrer(): void {

    if (!this.patientId) {
      this.alertService.error('Patient introuvable');
      return;
    }

    if (!this.consultationId) {
      this.alertService.error('Consultation introuvable');
      return;
    }

    if (this.medicaments.length === 0) {
      this.alertService.error('Ajoutez au moins un médicament');
      return;
    }

    const invalide = this.medicaments.some(
      med =>
        !med.nom.trim() ||
        !med.posologie.trim() ||
        !med.duree.trim() ||
        !med.quantite.trim()
    );

    if (invalide) {
      this.alertService.error(
        'Veuillez remplir tous les champs des médicaments'
      );
      return;
    }

    const data = {
      patient: this.patientId,
      consultation: this.consultationId,
      medicaments: this.medicaments,
      statut: this.statut
    };

    console.log('DONNÉES ORDONNANCE :', data);

    this.isSaving = true;

    this.http
      .post<PrescriptionData>(this.api, data)
      .subscribe({

        next: (result) => {

          console.log('ORDONNANCE ENREGISTRÉE :', result);

          this.isSaving = false;

          if (!result?._id) {
            this.alertService.error(
              'Ordonnance enregistrée mais son ID est introuvable.'
            );
            return;
          }

          this.ordonnanceId = result._id;
          this.ordonnanceEnregistree = true;

          this.alertService.success(
            'Ordonnance enregistrée avec succès.'
          );

          this.chargerHistorique();

          // Fermer la modale après un court délai
          setTimeout(() => {
            this.fermerFormModal();
          }, 800);
        },

        error: (error) => {

          this.isSaving = false;

          console.error('ERREUR ORDONNANCE :', error);
          console.error('MESSAGE BACKEND :', error.error);

          this.alertService.error(
            error.error?.message ||
            'Erreur lors de l’enregistrement de l’ordonnance.'
          );
        }
      });
  }


  // =====================================================
  // TÉLÉCHARGER PDF ORDONNANCE
  // =====================================================

  telechargerPDFOrdonnance(ordonnance: PrescriptionData): void {

    const id = ordonnance?._id;

    if (!id) {
      this.alertService.error('Ordonnance introuvable.');
      return;
    }

    this.http
      .get(`${this.api}/${id}/pdf`, { responseType: 'blob' })
      .subscribe({

        next: (blob: Blob) => {

          const url = window.URL.createObjectURL(blob);
          const lien = document.createElement('a');

          lien.href = url;
          lien.download = `ordonnance-${id}.pdf`;

          document.body.appendChild(lien);
          lien.click();
          document.body.removeChild(lien);
          window.URL.revokeObjectURL(url);
        },

        error: (error) => {
          console.error('ERREUR TÉLÉCHARGEMENT PDF :', error);
          this.alertService.error(
            'Impossible de télécharger l’ordonnance PDF.'
          );
        }
      });
  }


  // =====================================================
  // CHARGER HISTORIQUE ORDONNANCES
  // =====================================================

  chargerHistorique(): void {

    if (!this.patientId) return;

    this.http
      .get<PrescriptionData[]>(`${this.api}/patient/${this.patientId}`)
      .subscribe({

        next: (data) => {
          console.log('HISTORIQUE ORDONNANCES :', data);
          this.anciennesOrdonnances = data || [];
        },

        error: (error) => {
          console.error('ERREUR HISTORIQUE :', error);
          this.anciennesOrdonnances = [];
        }
      });
  }


  // =====================================================
  // CHARGER EXAMENS
  // =====================================================

  chargerExamens(): void {

    if (!this.patientId) return;

    this.http
      .get<ExamenData[]>(`${this.apiExamen}/patient/${this.patientId}`)
      .subscribe({

        next: (data) => {
          console.log('DEMANDES EXAMENS :', data);
          this.demandesExamens = data || [];
        },

        error: (error) => {
          console.error('ERREUR EXAMENS :', error);
          this.demandesExamens = [];
        }
      });
  }


  // =====================================================
  // OUVRIR NOUVEL EXAMEN
  // =====================================================

  ouvrirNouvelExamen(): void {
    this.router.navigate(['/dashboard/consultation'], {
      queryParams: {
        patientId: this.patientId,
        action: 'examen'
      }
    });
  }


  // =====================================================
  // ARCHIVER
  // =====================================================

  archiver(id: string): void {

    if (!confirm('Voulez-vous archiver cette ordonnance ?')) return;

    this.http
      .patch(`${this.api}/${id}/archive`, {})
      .subscribe({

        next: () => {
          this.chargerHistorique();
        },

        error: (error) => {
          console.error('ERREUR ARCHIVAGE :', error);
          this.alertService.error('Erreur lors de l’archivage.');
        }
      });
  }


  // =====================================================
  // ANNULER
  // =====================================================

  annuler(): void {
    this.router.navigate(['/dashboard/consultation']);
  }


  // =====================================================
  // HELPERS AFFICHAGE
  // =====================================================

  getNomPatientOrdonnance(ordonnance: any): string {

    if (!ordonnance?.patient) return 'Patient';

    if (typeof ordonnance.patient === 'object') {
      const prenom = ordonnance.patient.prenom || '';
      const nom = ordonnance.patient.nom || '';
      return `${prenom} ${nom}`.trim() || 'Patient';
    }

    return 'Patient';
  }


  getResumeMedicaments(ordonnance: any): string {

    if (!Array.isArray(ordonnance?.medicaments)) return '';

    return ordonnance.medicaments
      .map((m: any) => {
        let ligne = m.nom || '';
        if (m.posologie) ligne += ` ${m.posologie}`;
        if (m.duree) ligne += ` pendant ${m.duree}`;
        return ligne;
      })
      .join(' — ');
  }


  formatDateLongue(date: string | undefined): string {

    if (!date) return '';

    const d = new Date(date);
    if (isNaN(d.getTime())) return '';

    const mois = [
      'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
      'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'
    ];

    return `${d.getDate()} ${mois[d.getMonth()]} ${d.getFullYear()}`;
  }


  getNomPatientExamen(examen: any): string {

    if (!examen?.patient) return 'Patient';

    if (typeof examen.patient === 'object') {
      const prenom = examen.patient.prenom || '';
      const nom = examen.patient.nom || '';
      return `${prenom} ${nom}`.trim() || 'Patient';
    }

    return 'Patient';
  }


  getDateInfoExamen(examen: any): string {

    if (examen.statut === 'RESULTAT_RECU' && examen.dateResultat) {
      return `Résultat reçu le ${this.formatDateLongue(examen.dateResultat)}`;
    }

    if (examen.createdAt) {
      return `Demandée le ${this.formatDateLongue(examen.createdAt)}`;
    }

    return '';
  }


  getBadgeLabelExamen(statut: string): string {

    const s = String(statut || '').toUpperCase();

    if (s === 'EN_ATTENTE') return 'En attente';
    if (s === 'RESULTAT_RECU') return 'Résultat reçu';
    if (s === 'ANNULE') return 'Annulé';

    return statut || '—';
  }


  getBadgeClassExamen(statut: string): string {

    const s = String(statut || '').toUpperCase();

    if (s === 'EN_ATTENTE') return 'badge-attente';
    if (s === 'RESULTAT_RECU') return 'badge-recue';
    if (s === 'ANNULE') return 'badge-annule';

    return 'badge-attente';
  }


  formatDate(date: string | undefined): string {

    if (!date) return '';

    return new Date(date).toLocaleDateString('fr-FR');
  }
}