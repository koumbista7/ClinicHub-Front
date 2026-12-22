
import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  Component,
  EventEmitter,
  Inject,
  Input,
  OnInit,
  Output,
  PLATFORM_ID
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Patient, PatientService } from '../../services/patient.service';
import {
  FactureService,
  LignePrestationFacture,
  NouvelleFacturePayload
} from '../../services/facturation.service';
import {
  Prestation,
  PrestationService
} from '../../services/prestation.service';

export interface PatientFacture {
  _id: string;
  nom: string;
  prenom: string;
  telephone?: string;
}

@Component({
  selector: 'app-modale-nouvelle-facture',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './modale-nouvelle-facture.component.html',
  styleUrls: ['./modale-nouvelle-facture.component.css']
})
export class ModaleNouvelleFactureComponent implements OnInit {
  @Input() patientPreSelectionne?: PatientFacture;

  @Output() fermer = new EventEmitter<void>();
  @Output() factureCreee = new EventEmitter<any>();

  readonly modesPaiement: NouvelleFacturePayload['modePaiement'][] = [
    'Espèces',
    'Mobile Money',
    'Carte'
  ];

  recherchePatient = '';
  patientsCatalogue: Patient[] = [];
  patientsTrouves: Patient[] = [];
  patientSelectionne?: Patient;

  afficherDropdownPatient = false;
  erreurRecherchePatient = '';

  prestationsCatalogue: Prestation[] = [];
  lignes: LignePrestationFacture[] = [];

  afficherDropdownPrestation = true;
  recherchePrestation = '';
  erreurCatalogue = '';

  remise = 0;

  modePaiement: NouvelleFacturePayload['modePaiement'] = 'Espèces';

  isSaving = false;
  erreur: string | null = null;

  constructor(
    private readonly patientService: PatientService,
    private readonly factureService: FactureService,
    private readonly prestationService: PrestationService,
    @Inject(PLATFORM_ID) private readonly platformId: object
  ) {}

  ngOnInit(): void {
    if (this.patientPreSelectionne) {
      // Le patient présélectionné provient d'un autre écran.
      this.patientSelectionne = this.patientPreSelectionne as Patient;

      this.recherchePatient = [
        this.patientPreSelectionne.prenom,
        this.patientPreSelectionne.nom
      ].filter(Boolean).join(' ');
    }

    // Les appels HTTP ne sont lancés que dans le navigateur.
    if (isPlatformBrowser(this.platformId)) {
      this.chargerPatients();
      this.chargerCatalogue();
    }
  }

  private chargerPatients(): void {
    this.patientService.getPatients().subscribe({
      next: (patients) => {
        this.patientsCatalogue = Array.isArray(patients)
          ? patients
          : [];

        this.rechercherPatients();
      },
      error: () => {
        this.erreurRecherchePatient =
          'Impossible de charger la liste des patients.';
      }
    });
  }

  private chargerCatalogue(): void {
    this.prestationService.findAll().subscribe({
      next: (prestations) => {
        this.prestationsCatalogue = (
          Array.isArray(prestations) ? prestations : []
        ).filter((prestation) => prestation.actif !== false);
      },
      error: () => {
        this.erreurCatalogue =
          'Impossible de charger le catalogue de prestations.';
      }
    });
  }

  rechercherPatients(): void {
    const terme = this.recherchePatient
      .trim()
      .toLocaleLowerCase('fr-FR');

    if (terme.length < 2 || this.patientSelectionne) {
      this.patientsTrouves = [];
      return;
    }

    this.patientsTrouves = this.patientsCatalogue
      .filter((patient) => {
        const numeroTelephone = String(patient.telephone || '')
          .replace(/\D/g, '');
        const numeroRecherche = terme.replace(/\D/g, '');
        const texte = [
          patient.prenom || '',
          patient.nom || '',
          patient.telephone || ''
        ].join(' ').toLocaleLowerCase('fr-FR');

        return texte.includes(terme) || (
          numeroRecherche.length >= 2 &&
          numeroTelephone.includes(numeroRecherche)
        );
      })
      .slice(0, 10);

    this.afficherDropdownPatient = true;
  }

  selectionnerPatient(patient: Patient): void {
    this.patientSelectionne = patient;

    this.recherchePatient = [
      patient.prenom || '',
      patient.nom || ''
    ].filter(Boolean).join(' ');

    this.afficherDropdownPatient = false;
    this.patientsTrouves = [];
    this.erreur = null;
  }

  changerPatient(): void {
    this.patientSelectionne = undefined;
    this.recherchePatient = '';
    this.patientsTrouves = [];
    this.afficherDropdownPatient = true;
  }

  get initialesPatient(): string {
    const prenom = this.patientSelectionne?.prenom || '';
    const nom = this.patientSelectionne?.nom || '';

    return `${prenom.charAt(0)}${nom.charAt(0)}`
      .toUpperCase() || '?';
  }

  get prestationsFiltrees(): Prestation[] {
    const terme = this.recherchePrestation
      .trim()
      .toLocaleLowerCase('fr-FR');

    return this.prestationsCatalogue.filter((prestation) => {
      const texte = `${prestation.nom || ''} ${
        prestation.categorie || ''
      }`.toLocaleLowerCase('fr-FR');

      return texte.includes(terme);
    });
  }

  ajouterPrestation(prestation: Prestation): void {
    const id = prestation._id || prestation.id;

    if (!id) {
      this.erreur = 'Cette prestation ne possède pas d’identifiant valide.';
      return;
    }

    const montant = Number(prestation.tarif);

    if (!Number.isFinite(montant) || montant < 0) {
      this.erreur = 'Le tarif de cette prestation est invalide.';
      return;
    }

    this.lignes = [
      ...this.lignes,
      {
        prestationId: id,
        libelle: prestation.nom,
        montant
      }
    ];

    this.recherchePrestation = '';
    this.afficherDropdownPrestation = true;
    this.erreur = null;
  }

  supprimerLigne(index: number): void {
    if (this.isSaving) return;

    this.lignes = this.lignes.filter(
      (_ligne, ligneIndex) => ligneIndex !== index
    );

    this.erreur = null;
  }

  get sousTotal(): number {
    return this.lignes.reduce(
      (total, ligne) => total + (Number(ligne.montant) || 0),
      0
    );
  }

  get remiseValide(): number {
    const valeur = Number(this.remise);

    if (!Number.isFinite(valeur)) return 0;

    return Math.min(
      Math.max(0, valeur),
      this.sousTotal
    );
  }

  get total(): number {
    return Math.max(0, this.sousTotal - this.remiseValide);
  }

  normaliserRemise(): void {
    this.remise = this.remiseValide;
  }

  choisirModePaiement(
    mode: NouvelleFacturePayload['modePaiement']
  ): void {
    this.modePaiement = mode;
  }

  getMontantFormate(montant: number): string {
    return `${new Intl.NumberFormat('fr-FR', {
      maximumFractionDigits: 0
    }).format(Number(montant) || 0)} F`;
  }

  private construirePayload(
    statut: NouvelleFacturePayload['statut']
  ): NouvelleFacturePayload | null {
    if (!this.patientSelectionne?._id) {
      this.erreur = 'Veuillez sélectionner un patient.';
      return null;
    }

    if (this.lignes.length === 0) {
      this.erreur = 'Ajoutez au moins une prestation.';
      return null;
    }

    if (this.total <= 0) {
      this.erreur = 'Le total de la facture doit être supérieur à zéro.';
      return null;
    }

    return {
      patientId: this.patientSelectionne._id,
      patientNom: [
        this.patientSelectionne.prenom || '',
        this.patientSelectionne.nom || ''
      ].filter(Boolean).join(' '),
      prestations: this.lignes.map((ligne) => ({ ...ligne })),
      sousTotal: this.sousTotal,
      remise: this.remiseValide,
      total: this.total,
      modePaiement: this.modePaiement,
      statut
    };
  }

  facturerSansEncaisser(): void {
    this.enregistrer('En attente');
  }

  encaisserEtGenerer(): void {
    this.enregistrer('Payée');
  }

  private enregistrer(
    statut: NouvelleFacturePayload['statut']
  ): void {
    if (this.isSaving) return;

    const payload = this.construirePayload(statut);
    if (!payload) return;

    this.isSaving = true;
    this.erreur = null;

    this.factureService.creerFactureManuelle(payload).subscribe({
      next: (facture) => {
        this.isSaving = false;
        this.factureCreee.emit(facture);
        this.fermer.emit();
      },
      error: (error) => {
        const message = error?.error?.message;

        this.erreur = Array.isArray(message)
          ? message.join(' ')
          : String(
              message ||
              'Erreur lors de la création de la facture.'
            );

        this.isSaving = false;
      }
    });
  }

  annuler(): void {
    if (!this.isSaving) {
      this.fermer.emit();
    }
  }

  trackByPatient(_index: number, patient: Patient): string {
    return String(
      patient._id ||
      patient.email ||
      `${patient.prenom}-${patient.nom}`
    );
  }

  trackByPrestation(_index: number, prestation: Prestation): string {
    return String(
      prestation._id ||
      prestation.id ||
      prestation.nom
    );
  }
}
