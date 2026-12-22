import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { Prestation, PrestationService } from '../services/prestation.service';
import { MotifConsultation } from '../models/motif-consultation.enum';

@Component({
  selector: 'app-prestation-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './prestation.html',
  styleUrls: ['./prestation.css']
})
export class PrestationPageComponent implements OnInit {
  nomUtilisateur = '';
  initialesUtilisateur = '';
  prestations: Prestation[] = [];
  prestationsAffichees: Prestation[] = [];
  recherche = '';
  isLoading = true;
  erreurChargement = '';
  messageAction = '';
  messageActionType: 'success' | 'error' = 'success';
  showModal = false;
  isEditing = false;
  readonly motifsConsultation = Object.values(MotifConsultation);
  prestationEnEdition: Partial<Prestation> = this.prestationVide();

  constructor(
    private prestationService: PrestationService,
    private authService: AuthService,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const utilisateur = this.authService.getCurrentUser();
    const role = Array.isArray(utilisateur?.role) ? utilisateur.role[0] : utilisateur?.role;
    const roleNormalise = String(role || '').toUpperCase().replace(/^ROLE_/, '').replace(/[\s-]+/g, '_');

    if (!['RESPONSABLE_CABINET', 'ADMIN'].includes(roleNormalise)) {
      void this.router.navigate(['/dashboard']);
      return;
    }

    this.nomUtilisateur = `${utilisateur?.prenom || ''} ${utilisateur?.nom || ''}`.trim() || 'Responsable Cabinet';
    this.initialesUtilisateur = this.getInitiales(this.nomUtilisateur);
    this.chargerPrestations();
  }

  chargerPrestations(): void {
    this.isLoading = true;
    this.erreurChargement = '';

    this.prestationService.findAllAdmin().subscribe({
      next: (prestations) => {
        this.prestations = prestations;
        this.appliquerRecherche();
        this.isLoading = false;
      },
      error: () => {
        this.erreurChargement = 'Impossible de charger les prestations. Vérifiez la connexion au serveur.';
        this.messageAction = this.erreurChargement;
        this.messageActionType = 'error';
        this.isLoading = false;
      }
    });
  }

  appliquerRecherche(): void {
    const terme = this.recherche.trim().toLocaleLowerCase('fr-FR');
    this.prestationsAffichees = terme
      ? this.prestations.filter((prestation) =>
          `${prestation.nom} ${prestation.categorie}`.toLocaleLowerCase('fr-FR').includes(terme)
        )
      : [...this.prestations];
  }

  ouvrirAjout(): void {
    this.prestationEnEdition = this.prestationVide();
    this.isEditing = false;
    this.showModal = true;
  }

  ouvrirEdition(prestation: Prestation): void {
    this.prestationEnEdition = { ...prestation };
    this.isEditing = true;
    this.showModal = true;
  }

  fermerModal(): void {
    this.showModal = false;
    this.prestationEnEdition = this.prestationVide();
    this.isEditing = false;
  }

  sauvegarder(): void {
    const prestation = this.prestationEnEdition;
    const tarif = Number(prestation.tarif);

    if (!prestation.nom?.trim() || !Number.isFinite(tarif) || tarif < 0) {
      this.messageAction = 'Le nom et un tarif positif ou nul sont obligatoires.';
      this.messageActionType = 'error';
      return;
    }

    const payload: Partial<Prestation> = {
      ...prestation,
      nom: prestation.nom.trim(),
      tarif,
      ...(prestation.typeTarif === 'Fixe' ? { ajustementMax: undefined } : {})
    };

    const request = this.isEditing && prestation._id
      ? this.prestationService.update(prestation._id, payload)
      : this.prestationService.create(payload);

    request.subscribe({
      next: () => {
        this.messageAction = this.isEditing ? 'Prestation modifiée.' : 'Prestation ajoutée.';
        this.messageActionType = 'success';
        this.fermerModal();
        this.chargerPrestations();
      },
      error: (error) => {
        this.messageAction = this.getMessageErreur(error, 'Enregistrement impossible. Vérifiez les informations saisies.');
        this.messageActionType = 'error';
      }
    });
  }

  desactiver(prestation: Prestation): void {
    if (!prestation._id || !isPlatformBrowser(this.platformId)) return;
    if (!window.confirm(`Désactiver la prestation « ${prestation.nom} » ?`)) return;

    this.prestationService.desactiver(prestation._id).subscribe({
      next: () => {
        this.messageAction = 'Prestation désactivée.';
        this.messageActionType = 'success';
        this.chargerPrestations();
      },
      error: (error) => {
        this.messageAction = this.getMessageErreur(error, 'Impossible de désactiver cette prestation.');
        this.messageActionType = 'error';
      }
    });
  }

  getMontantFormate(montant: number): string {
    return `${new Intl.NumberFormat('fr-FR').format(Number(montant) || 0)} F`;
  }

  getInitiales(nom: string): string {
    return String(nom || '').trim().split(/\s+/).filter(Boolean)
      .slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join('') || 'R';
  }

  trackByPrestationId(_index: number, prestation: Prestation): string {
    return prestation._id || prestation.id || prestation.nom;
  }

  private getMessageErreur(error: any, fallback: string): string {
    const message = error?.error?.message;
    return Array.isArray(message) ? message.join(' ') : String(message || fallback);
  }

  private prestationVide(): Partial<Prestation> {
    return {
      nom: '',
      categorie: 'Consultation',
      tarif: 0,
      typeTarif: 'Fixe',
      actif: true,
      description: ''
    };
  }
}
