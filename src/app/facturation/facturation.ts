import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, Inject, OnDestroy, OnInit, PLATFORM_ID } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { jsPDF } from 'jspdf';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { AuthService } from '../services/auth.service';
import { PatientService } from '../services/patient.service';
import { Facture, FactureService } from '../services/facturation.service';
import { ModaleNouvelleFactureComponent, PatientFacture } from './modale-nouvelle-facture/modale-nouvelle-facture.component';

interface RevenuMedecin {
  nom: string;
  montant: number;
  pourcentage: number;
}

@Component({
  selector: 'app-facturation',
  standalone: true,
  imports: [CommonModule, FormsModule, ModaleNouvelleFactureComponent],
  templateUrl: './facturation.html',
  styleUrls: ['./facturation.css']
})
export class Facturation implements OnInit, OnDestroy {
  filtreActif: 'toutes' | 'en-attente' | 'payees' = 'toutes';
  factures: Facture[] = [];
  utilisateur: any = null;
  patient: any = null;
  recherche = '';
  isLoading = true;
  erreurChargement = '';
  factureEnCours: string | null = null;
  messageAction = '';
  afficherModaleFacture = false;
  patientPreSelectionne?: PatientFacture;
  moisSelectionne = this.getMoisCourant();
  factureApercuUrl: SafeResourceUrl | null = null;
  factureApercuTitre = '';
  private factureApercuObjectUrl: string | null = null;

  constructor(
    private factureService: FactureService,
    private authService: AuthService,
    private patientService: PatientService,
    private sanitizer: DomSanitizer,
    private changeDetector: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnDestroy(): void {
    this.libererApercuFacture();
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const utilisateurEnCache = this.authService.getCurrentUser();
    this.utilisateur = utilisateurEnCache;

    this.authService.getProfile().subscribe({
      next: (utilisateur) => {
        this.utilisateur = utilisateur || utilisateurEnCache;
        this.chargerFacturesSelonRole();
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.utilisateur = utilisateurEnCache;
        if (this.utilisateur) {
          this.chargerFacturesSelonRole();
          this.changeDetector.detectChanges();
          return;
        }

        this.erreurChargement = 'Impossible de vérifier votre session. Veuillez vous reconnecter.';
        this.isLoading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  private chargerFacturesSelonRole(): void {
    if (this.isSecretaire || this.isResponsableCabinet) {
      this.chargerToutesFactures();
    } else {
      this.chargerFacturesPatient();
    }
  }

  private chargerToutesFactures(): void {
    this.factureService.getToutesFactures().subscribe({
      next: (factures) => {
        this.factures = factures;
        this.isLoading = false;
      },
      error: () => {
        this.erreurChargement = 'Impossible de charger les paiements. Vérifiez la connexion au serveur.';
        this.isLoading = false;
      }
    });
  }

  private chargerFacturesPatient(): void {
    const user = this.utilisateur;
    const userId = String(user?._id || user?.id || user?.authId || '');
    const email = String(user?.email || '').trim().toLowerCase();

    this.patientService.getPatients().subscribe({
      next: (patients: any[]) => {
        this.patient = patients.find((patient) => {
          const ids = [patient?._id, patient?.id, patient?.userId, patient?.authId,
            patient?.utilisateurId, patient?.user?._id, patient?.user?.id];
          const patientEmail = String(patient?.email || patient?.user?.email || '')
            .trim().toLowerCase();
          return ids.some((id) => id && String(id) === userId) ||
            (!!email && patientEmail === email);
        }) || null;

        const patientId = String(this.patient?._id || this.patient?.id || '');
        if (!patientId) {
          this.erreurChargement = 'Votre dossier patient est introuvable.';
          this.isLoading = false;
          return;
        }

        this.factureService.getFacturesPatient(patientId).subscribe({
          next: (factures) => {
            this.factures = factures;
            this.isLoading = false;
          },
          error: () => {
            this.erreurChargement = 'Impossible de charger vos factures.';
            this.isLoading = false;
          }
        });
      },
      error: () => {
        this.erreurChargement = 'Impossible de retrouver votre dossier patient.';
        this.isLoading = false;
      }
    });
  }

  get isSecretaire(): boolean {
    const role = Array.isArray(this.utilisateur?.role)
      ? this.utilisateur.role[0]
      : this.utilisateur?.role;
    return String(role || '').toUpperCase().replace(/^ROLE_/, '').replace(/[\s-]+/g, '_') === 'SECRETAIRE';
  }

  get isResponsableCabinet(): boolean {
    const role = Array.isArray(this.utilisateur?.role)
      ? this.utilisateur.role[0]
      : this.utilisateur?.role;
    return String(role || '').toUpperCase().replace(/^ROLE_/, '').replace(/[\s-]+/g, '_') === 'RESPONSABLE_CABINET';
  }

  get totalFactureMois(): number {
    return this.facturesDuMois.reduce((total, facture) => total + facture.montant, 0);
  }

  get totalEncaisseMois(): number {
    return this.facturesDuMois.filter((facture) => facture.statut === 'Payée').reduce((total, facture) => total + facture.montant, 0);
  }

  get totalImpayesMois(): number {
    return this.facturesDuMois.filter((facture) => facture.statut === 'En attente').reduce((total, facture) => total + facture.montant, 0);
  }

  get tauxRecouvrement(): number {
    return this.totalFactureMois ? Math.round((this.totalEncaisseMois / this.totalFactureMois) * 100) : 0;
  }

  get facturesDuMois(): Facture[] {
    return this.factures.filter((facture) => facture.date?.startsWith(this.moisSelectionne));
  }

  get facturesRecentes(): Facture[] {
    return [...this.factures].sort((a, b) => this.dateValeur(b.date) - this.dateValeur(a.date)).slice(0, 4);
  }

  get revenusParMedecin(): RevenuMedecin[] {
    const revenus = new Map<string, number>();
    this.facturesDuMois.forEach((facture) => {
      const nom = facture.medecinNom || facture.prestations?.[0]?.medecinNom || 'Non attribué';
      revenus.set(nom, (revenus.get(nom) || 0) + facture.montant);
    });
    const maximum = Math.max(...revenus.values(), 1);
    return [...revenus.entries()].map(([nom, montant]) => ({ nom, montant, pourcentage: Math.round((montant / maximum) * 100) })).sort((a, b) => b.montant - a.montant);
  }

  private getMoisCourant(): string {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  private dateValeur(date: string): number {
    const valeur = new Date(date).getTime();
    return Number.isNaN(valeur) ? 0 : valeur;
  }

  setMoisSelectionne(): void {}

  exporterFactures(): void {
    this.facturesRecentes.forEach((facture) => this.telechargerPdf(facture));
  }

  get nomUtilisateur(): string {
    return `${this.utilisateur?.prenom || ''} ${this.utilisateur?.nom || ''}`.trim() || 'Secrétaire';
  }

  get initialesUtilisateur(): string {
    return `${this.utilisateur?.prenom?.charAt(0) || ''}${this.utilisateur?.nom?.charAt(0) || ''}`.toUpperCase() || 'S';
  }

  get patientDisplayName(): string {
    return `${this.patient?.prenom || ''} ${this.patient?.nom || ''}`.trim() || 'Patient';
  }

  get patientInitials(): string {
    return `${this.patient?.prenom?.charAt(0) || ''}${this.patient?.nom?.charAt(0) || ''}`.toUpperCase() || 'P';
  }

  get facturesFiltrees(): Facture[] {
    const recherche = this.recherche.trim().toLocaleLowerCase('fr-FR');
    return this.factures.filter((facture) => {
      const statutOk = this.filtreActif === 'toutes' ||
        (this.filtreActif === 'en-attente' && facture.statut === 'En attente') ||
        (this.filtreActif === 'payees' && facture.statut === 'Payée');
      const rechercheOk = !recherche ||
        `${facture.patientNom || ''} ${facture.libelle} ${facture.code || ''} ${facture.reference || ''}`
          .toLocaleLowerCase('fr-FR').includes(recherche);
      return statutOk && rechercheOk;
    });
  }

  get soldeRestant(): number {
    return this.factures.filter((facture) => facture.statut === 'En attente')
      .reduce((total, facture) => total + facture.montant, 0);
  }

  get encaisseAujourdhui(): number {
    const today = new Date();
    return this.factures
      .filter((facture) => facture.statut === 'Payée' && this.memeJour(facture.updatedAt || facture.date, today))
      .reduce((total, facture) => total + facture.montant, 0);
  }

  get totalMois(): number {
    const now = new Date();
    return this.factures.filter((facture) => {
      const date = new Date(facture.date);
      return facture.statut === 'Payée' && !Number.isNaN(date.getTime()) &&
        date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    }).reduce((total, facture) => total + facture.montant, 0);
  }

  private memeJour(value: string | undefined, cible: Date): boolean {
    if (!value) return false;
    const date = new Date(value);
    return !Number.isNaN(date.getTime()) && date.toDateString() === cible.toDateString();
  }

  getMontantFormate(montant: number): string {
    return `${new Intl.NumberFormat('fr-FR').format(Number(montant) || 0)} F`;
  }

  formatDate(dateIso: string): string {
    if (!dateIso) return 'Date non précisée';
    const date = new Date(dateIso);
    return Number.isNaN(date.getTime()) ? dateIso : new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' }).format(date);
  }

  libelleDate(facture: Facture): string {
    if (!facture.date) return '—';
    const date = new Date(facture.date);
    return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(date);
  }

  getBadgeClass(statut: string): string {
    return statut === 'Payée' ? 'badge badge-success' : 'badge badge-warning';
  }

  getInitiales(nom: string | undefined): string {
    return String(nom || 'Patient').trim().split(/\s+/).slice(0, 2)
      .map((part) => part.charAt(0)).join('').toUpperCase();
  }

  getId(facture: Facture): string {
  return String(facture._id || facture.id || '');
}

  trackByFactureId(_index: number, facture: Facture): string {
    return String(facture?._id || facture?.id || _index);
  }

  appliquerRecherche(): void {}

  setFiltre(filtre: 'toutes' | 'en-attente' | 'payees'): void {
    this.filtreActif = filtre;
  }

  ouvrirEncaissementGlobal(): void {
    this.patientPreSelectionne = undefined;
    this.afficherModaleFacture = true;
    this.messageAction = '';
  }

  ouvrirModalePourFacture(facture: Facture): void {
    const patientId = facture.patientId;
    const nomComplet = String(facture.patientNom || '').trim().split(/\s+/).filter(Boolean);
    this.patientPreSelectionne = patientId
      ? {
          _id: patientId,
          prenom: nomComplet.slice(0, -1).join(' '),
          nom: nomComplet[nomComplet.length - 1] || ''
        }
      : undefined;
    this.afficherModaleFacture = true;
    this.messageAction = '';
  }

  fermerModaleFacture(): void {
    this.afficherModaleFacture = false;
    this.patientPreSelectionne = undefined;
  }

  onFactureCreee(): void {
    this.fermerModaleFacture();
    this.chargerToutesFactures();
    this.messageAction = 'La facture a été créée avec succès.';
  }

  encaisser(facture: Facture): void {
    const id = this.getId(facture);
    if (!id || facture.statut === 'Payée' || this.factureEnCours) return;
    this.factureEnCours = id;
    this.messageAction = '';
    this.factureService.encaisserFacture(facture).subscribe({
      next: (updated) => {
        this.factures = this.factures.map((item) => this.getId(item) === id ? updated : item);
        this.factureEnCours = null;
        this.messageAction = 'Paiement enregistré.';
      },
      error: () => {
        this.factureEnCours = null;
        this.messageAction = 'Le paiement n’a pas pu être enregistré.';
      }
    });
  }

  payerMaintenant(): void {
    this.messageAction = this.soldeRestant > 0
      ? 'Veuillez contacter le secrétariat pour régler votre solde.'
      : 'Aucun solde à payer.';
  }

  telechargerPdf(facture: Facture): void {
    if (facture.pdfUrl && typeof window !== 'undefined') {
      window.open(facture.pdfUrl, '_blank');
      return;
    }

    this.genererPdfFacture(facture).save(
      `facture-${this.nettoyerNomFichier(facture.reference || this.getId(facture))}.pdf`
    );
  }

  previsualiserPdf(facture: Facture): void {
    if (!isPlatformBrowser(this.platformId)) return;

    if (facture.pdfUrl) {
      window.open(facture.pdfUrl, '_blank', 'noopener');
      return;
    }

    this.libererApercuFacture();
    this.factureApercuObjectUrl = URL.createObjectURL(
      this.genererPdfFacture(facture).output('blob')
    );
    this.factureApercuUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
      this.factureApercuObjectUrl
    );
    this.factureApercuTitre = `Aperçu de la facture ${facture.reference || facture.code}`;
  }

  fermerApercuFacture(): void {
    this.libererApercuFacture();
    this.factureApercuUrl = null;
    this.factureApercuTitre = '';
  }

  private libererApercuFacture(): void {
    if (this.factureApercuObjectUrl) {
      URL.revokeObjectURL(this.factureApercuObjectUrl);
      this.factureApercuObjectUrl = null;
    }
  }

  private genererPdfFacture(facture: Facture): jsPDF {
    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 16;
    const right = pageWidth - margin;
    const patientName = this.patientDisplayName;
    const invoiceReference = facture.reference || facture.code || this.getId(facture);
    const paid = facture.statut === 'Payée';
    const prestations = facture.prestations?.length
      ? facture.prestations
      : [{ prestationId: '', libelle: facture.libelle || 'Prestation', montant: facture.montant }];

    const drawHeader = (continued = false): number => {
      pdf.setFillColor(11, 61, 44);
      pdf.circle(margin + 6, 18, 6, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7);
      pdf.text('CH', margin + 6, 19, { align: 'center' });

      pdf.setTextColor(11, 61, 44);
      pdf.setFont('times', 'bold');
      pdf.setFontSize(15);
      pdf.text('ClinicHub', margin + 15, 17);
      pdf.setTextColor(112, 112, 105);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.text('Espace patient', margin + 15, 21);

      pdf.setTextColor(11, 61, 44);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.text(continued ? 'FACTURE — SUITE' : 'FACTURE', right, 16, { align: 'right' });
      pdf.setTextColor(112, 112, 105);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      if (!continued) {
        pdf.text(`N° ${invoiceReference}`, right, 21, { align: 'right' });
        pdf.text(`Émise le ${this.formatDate(facture.date)}`, right, 26, { align: 'right' });
      }

      pdf.setDrawColor(11, 61, 44);
      pdf.setLineWidth(0.7);
      pdf.line(margin, 31, right, 31);

      if (!continued) {
        pdf.setTextColor(142, 142, 132);
        pdf.setFontSize(7);
        pdf.text('FACTURÉ À', margin, 41);
        pdf.text('CONSULTATION', right, 41, { align: 'right' });

        pdf.setTextColor(38, 42, 39);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9);
        pdf.text(patientName, margin, 47);
        pdf.text(facture.medecinNom || 'Médecin', right, 47, { align: 'right' });

        pdf.setTextColor(92, 92, 88);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        if (this.patient?.adresse) pdf.text(String(this.patient.adresse), margin, 53);
        if (this.patient?.telephone) pdf.text(`Tél. ${this.patient.telephone}`, margin, 58);
        pdf.text(this.formatDate(facture.date), right, 53, { align: 'right' });

        pdf.saveGraphicsState();
        pdf.setTextColor(paid ? 86 : 166, paid ? 122 : 105, paid ? 64 : 40);
        pdf.setDrawColor(paid ? 86 : 166, paid ? 122 : 105, paid ? 64 : 40);
        pdf.setLineWidth(0.8);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(16);
        pdf.text(paid ? 'PAYÉE' : 'EN ATTENTE', right - 4, 66, { align: 'right', angle: 350 });
        pdf.restoreGraphicsState();
      }

      return continued ? 43 : 73;
    };

    let y = drawHeader();
    const colQuantity = pageWidth - 86;
    const colUnitPrice = pageWidth - 59;
    const colAmount = right - 2;

    const drawTableHeader = (): void => {
      pdf.setFillColor(11, 61, 44);
      pdf.roundedRect(margin, y, pageWidth - margin * 2, 9, 1.5, 1.5, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7);
      pdf.text('PRESTATION', margin + 4, y + 6);
      pdf.text('QTÉ', colQuantity, y + 6, { align: 'center' });
      pdf.text('PRIX UNIT.', colUnitPrice, y + 6, { align: 'right' });
      pdf.text('MONTANT', colAmount, y + 6, { align: 'right' });
      y += 14;
    };

    drawTableHeader();
    prestations.forEach((prestation) => {
      const description = pdf.splitTextToSize(
        prestation.libelle || 'Prestation',
        pageWidth - margin * 2 - 94
      ) as string[];
      const detail = (prestation as any).description;
      const detailLines = detail
        ? pdf.splitTextToSize(String(detail), pageWidth - margin * 2 - 94) as string[]
        : [];
      const rowHeight = Math.max(12, (description.length + detailLines.length) * 4 + 5);

      if (y + rowHeight > pageHeight - 54) {
        pdf.addPage();
        y = drawHeader(true);
        drawTableHeader();
      }

      pdf.setTextColor(38, 42, 39);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.text(description, margin + 4, y + 2);
      if (detailLines.length) {
        pdf.setTextColor(112, 112, 105);
        pdf.setFontSize(7);
        pdf.text(detailLines, margin + 4, y + 6);
      }

      pdf.setTextColor(38, 42, 39);
      pdf.setFontSize(8);
      pdf.text('1', colQuantity, y + 3, { align: 'center' });
      pdf.text(this.getMontantFormate(prestation.montant), colUnitPrice, y + 3, { align: 'right' });
      pdf.text(this.getMontantFormate(prestation.montant), colAmount, y + 3, { align: 'right' });
      y += rowHeight;
      pdf.setDrawColor(218, 215, 205);
      pdf.setLineWidth(0.25);
      pdf.line(margin, y, right, y);
      y += 5;
    });

    if (y > pageHeight - 88) {
      pdf.addPage();
      y = drawHeader(true);
    }

    const subTotal = Number(facture.sousTotal ?? prestations.reduce((sum, item) => sum + (Number(item.montant) || 0), 0));
    const discount = Number(facture.remise || 0);
    const totalsLeft = right - 78;
    const drawTotal = (label: string, value: string, bold = false): void => {
      pdf.setFont('helvetica', bold ? 'bold' : 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(bold ? 11 : 112, bold ? 61 : 112, bold ? 44 : 105);
      pdf.text(label, totalsLeft, y);
      pdf.text(value, right, y, { align: 'right' });
      y += 7;
    };
    drawTotal('Sous-total', this.getMontantFormate(subTotal));
    drawTotal('Remise', `− ${this.getMontantFormate(discount)}`);
    pdf.setFillColor(235, 245, 224);
    pdf.roundedRect(totalsLeft - 3, y - 4, right - totalsLeft + 5, 13, 1.5, 1.5, 'F');
    drawTotal('TOTAL', `${this.getMontantFormate(facture.montant)} CFA`, true);
    y += 5;

    if (y > pageHeight - 65) {
      pdf.addPage();
      y = drawHeader(true);
    }

    pdf.setFillColor(246, 245, 240);
    pdf.roundedRect(margin, y, pageWidth - margin * 2, 31, 2, 2, 'F');
    pdf.setTextColor(142, 142, 132);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.text('RÈGLEMENT', margin + 5, y + 7);
    const paymentDetails: Array<[string, string]> = [
      ['Mode de paiement', facture.modePaiement || 'Non renseigné'],
      [
        'Date de paiement',
        facture.datePaiement
          ? this.formatDate(facture.datePaiement)
          : paid ? 'Non renseignée' : 'En attente'
      ],
      ['Encaissé par', paid ? facture.encaissePar || 'Non renseigné' : '—']
    ];
    paymentDetails.forEach(([label, value], index) => {
      const lineY = y + 14 + index * 5;
      pdf.setTextColor(112, 112, 105);
      pdf.text(label, margin + 5, lineY);
      pdf.setTextColor(38, 42, 39);
      pdf.text(value, right - 5, lineY, { align: 'right' });
    });

    const footerY = pageHeight - 26;
    pdf.setDrawColor(218, 215, 205);
    pdf.line(margin, footerY - 5, right, footerY - 5);
    pdf.setTextColor(142, 142, 132);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.text('Merci de votre confiance.', margin, footerY + 2);
    pdf.text('Document généré par ClinicHub', margin, footerY + 7);
    pdf.setDrawColor(38, 42, 39);
    pdf.line(right - 43, footerY + 1, right, footerY + 1);
    pdf.setTextColor(112, 112, 105);
    pdf.text('Cachet du cabinet', right - 21.5, footerY + 6, { align: 'center' });

    return pdf;
  }

  private nettoyerNomFichier(value: string): string {
    return String(value || 'facture')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'facture';
  }
}