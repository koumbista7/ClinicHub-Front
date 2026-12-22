import {
  Component,
  OnDestroy,
  Inject,
  OnInit,
  PLATFORM_ID
} from '@angular/core';

import {
  CommonModule,
  isPlatformBrowser
} from '@angular/common';

import { forkJoin } from 'rxjs';

import { jsPDF } from 'jspdf';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { AuthService } from '../services/auth.service';
import { PatientService } from '../services/patient.service';
import { PrescriptionService } from '../services/prescription.service';
import { ExamenService } from '../services/examen.service';
import { MedecinService } from '../services/medecin.service';


@Component({
  selector: 'app-documents',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './documents.html',
  styleUrls: ['./documents.css']
})
export class Documents implements OnInit, OnDestroy {

  // =========================================================
  // ÉTAT
  // =========================================================

  ongletActif: 'ordonnances' | 'examens' = 'ordonnances';

  ordonnances: any[] = [];

  examens: any[] = [];

  medecins: any[] = [];

  patientConnecte: any = null;

  isLoading = true;

  erreur = '';

  documentPreviewUrl: SafeResourceUrl | null = null;
  documentPreviewTitle = '';
  private documentPreviewObjectUrl: string | null = null;


  // =========================================================
  // CONSTRUCTEUR
  // =========================================================

  constructor(
    private authService: AuthService,
    private patientService: PatientService,
    private prescriptionService: PrescriptionService,
    private examenService: ExamenService,
    private medecinService: MedecinService,
    private sanitizer: DomSanitizer,

    @Inject(PLATFORM_ID)
    private platformId: Object
  ) {}

  ngOnDestroy(): void {
    this.libererDocumentPreview();
  }


  // =========================================================
  // INITIALISATION
  // =========================================================

  ngOnInit(): void {

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.chargerMedecins();
  }

  private chargerMedecins(): void {
    this.medecinService.getMedecins().subscribe({
      next: (response: any) => {
        this.medecins = Array.isArray(response)
          ? response
          : response?.data || response?.medecins || [];
        this.chargerDocuments();
      },
      error: (error) => {
        console.error('Impossible de charger les médecins pour les documents.', error);
        this.chargerDocuments();
      }
    });
  }


  // =========================================================
  // CHANGER D'ONGLET
  // =========================================================

  changerOnglet(
    onglet: 'ordonnances' | 'examens'
  ): void {

    this.ongletActif = onglet;
  }


  // =========================================================
  // CHARGER LES DOCUMENTS
  // =========================================================

  chargerDocuments(): void {

    this.isLoading = true;
    this.erreur = '';

    const utilisateur =
      this.authService.getCurrentUser();

    const userId =
      utilisateur?._id ||
      utilisateur?.id ||
      utilisateur?.authId ||
      '';

    const email =
      String(
        utilisateur?.email || ''
      )
        .trim()
        .toLowerCase();


    this.patientService.getPatients().subscribe({

      next: (patients: any[]) => {

        this.patientConnecte =
          patients.find((patient: any) => {

            const ids = [

              patient?._id,

              patient?.id,

              patient?.userId,

              patient?.authId,

              patient?.utilisateurId,

              patient?.user?._id,

              patient?.user?.id,

              patient?.authentification?._id

            ];


            const patientEmail =
              String(

                patient?.email ||

                patient?.user?.email ||

                patient?.authentification?.email ||

                ''

              )
                .trim()
                .toLowerCase();


            return (

              ids.some(
                (id: any) =>
                  id &&
                  String(id) === String(userId)
              )

              ||

              (
                !!email &&
                patientEmail === email
              )

            );

          });


        const patientId =
          this.patientConnecte?._id ||
          this.patientConnecte?.id ||
          '';


        if (!patientId) {

          this.isLoading = false;

          this.erreur =
            'Profil patient introuvable.';

          return;
        }


        // =====================================================
        // CHARGER ORDONNANCES + EXAMENS
        // =====================================================

        forkJoin({

          ordonnances:
            this.prescriptionService
              .findByPatient(patientId),

          examens:
            this.examenService
              .getDemandes(patientId)

        }).subscribe({

          next: ({
            ordonnances,
            examens
          }) => {

            this.ordonnances =
              this.extraireListe(ordonnances);

            this.examens =
              this.extraireListe(examens);

            this.isLoading = false;
          },


          error: (error) => {

            console.error(
              'Erreur chargement documents :',
              error
            );

            this.isLoading = false;

            this.erreur =
              'Impossible de charger vos documents.';
          }

        });

      },


      error: (error) => {

        console.error(
          'Erreur récupération patients :',
          error
        );

        this.isLoading = false;

        this.erreur =
          'Impossible de retrouver votre profil patient.';
      }

    });

  }


  // =========================================================
  // EXTRAIRE UNE LISTE
  // =========================================================

  private extraireListe(
    response: any
  ): any[] {

    if (Array.isArray(response)) {
      return response;
    }

    return (
      response?.data ||

      response?.ordonnances ||

      response?.examens ||

      []
    );
  }


  // =========================================================
  // NOM PATIENT
  // =========================================================

  getNomPatient(): string {
    const nom = `${this.patientConnecte?.prenom || ''} ${this.patientConnecte?.nom || ''}`.trim();
    return nom || 'Patient';
  }


  // =========================================================
  // NOM MÉDECIN
  // =========================================================

  getNomMedecin(
    document: any
  ): string {

    const medecin = this.getMedecin(document);

    if (
      medecin &&
      typeof medecin === 'object'
    ) {

      const nomComplet =

        `${medecin?.prenom || ''} ` +

        `${medecin?.nom || ''}`

          .trim();


      if (nomComplet) return `Dr ${nomComplet}`;
    }

    if (document?.medecinNom) {
      return `Dr ${document.medecinNom}`;
    }

    const nomComplet = `${document?.medecinPrenom || ''} ${document?.medecinNom || ''}`.trim();
    if (nomComplet) return `Dr ${nomComplet}`;

    return 'Médecin';
  }

  private getMedecin(document: any): any {
    const source = document?.medecin ||
      document?.consultation?.medecin ||
      document?.prescripteur ||
      null;

    if (!source) return null;

    const id = typeof source === 'object'
      ? source?._id || source?.id
      : source;
    const medecinParId = id
      ? this.medecins.find((medecin: any) =>
        String(medecin?._id || medecin?.id) === String(id)
      )
      : null;

    if (typeof source === 'object') {
      return source?.nom || source?.prenom
        ? source
        : medecinParId || source;
    }

    return medecinParId || null;
  }


  // =========================================================
  // MÉDICAMENTS
  // =========================================================

  getMedicaments(
    ordonnance: any
  ): any[] {

    return Array.isArray(
      ordonnance?.medicaments
    )

      ? ordonnance.medicaments

      : [];
  }


  // =========================================================
  // LIBELLÉ EXAMEN
  // =========================================================

  getLibelleExamen(
    examen: any
  ): string {

    return (

      examen?.examen ||

      examen?.nom ||

      examen?.libelle ||

      examen?.type ||

      'Examen'

    );
  }


  // =========================================================
  // FORMAT DATE
  // =========================================================

  formatDate(
    date: any
  ): string {

    if (!date) {

      return 'Date non précisée';
    }


    const valeur =
      new Date(date);


    if (
      Number.isNaN(
        valeur.getTime()
      )
    ) {

      return String(date);
    }


    return valeur.toLocaleDateString(
      'fr-FR',
      {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }
    );
  }


  // =========================================================
  // =========================================================
  // PDF ORDONNANCE
  // =========================================================
  // =========================================================

  telechargerOrdonnance(
    ordonnance: any
  ): void {

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const pdf = this.genererPdfOrdonnance(ordonnance);
    pdf.save(`ordonnance-${this.nettoyerNomFichier(this.getNomPatient())}.pdf`);
  }

  previsualiserOrdonnance(ordonnance: any): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.ouvrirApercu(this.genererPdfOrdonnance(ordonnance), 'Aperçu de l’ordonnance');
  }

  private genererPdfOrdonnance(ordonnance: any): jsPDF {
    const pdf =
      new jsPDF();
    const pageWidth =
      pdf.internal.pageSize.getWidth();
    const patient =
      this.patientConnecte;
    const medecin =
      this.getMedecin(ordonnance);
    const date =
      this.formatDate(
        ordonnance?.createdAt ||
        ordonnance?.date
      );
    const medicaments =
      this.getMedicaments(
        ordonnance
      );

    const header = this.ajouterEnteteDocument(
      pdf,
      'ORDONNANCE',
      ordonnance,
      patient,
      medecin,
      date
    );
    let y = header.contentY;

    pdf.setTextColor(142, 142, 132);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.text('PRESCRIPTION', 14, y);
    y += 10;

    if (medicaments.length === 0) {
      pdf.setTextColor(92, 92, 88);
      pdf.setFontSize(10);
      pdf.text('Aucun médicament renseigné.', 14, y);
      y += 8;
    } else {
      medicaments.forEach((medicament: any, index: number) => {
        const nom = medicament?.nom || medicament?.medicament || 'Médicament';
        const details = [
          medicament?.posologie,
          medicament?.duree ? `Durée : ${medicament.duree}` : '',
          medicament?.quantite ? `Quantité : ${medicament.quantite}` : ''
        ].filter(Boolean).join(' · ');
        const detailLines = details
          ? pdf.splitTextToSize(details, pageWidth - 42) as string[]
          : [];
        const nameLines = pdf.splitTextToSize(nom, pageWidth - 42) as string[];
        const itemHeight = nameLines.length * 5 + detailLines.length * 5 + 6;

        if (y + itemHeight > 246) {
          pdf.addPage();
          this.ajouterEnteteSuite(pdf, 'ORDONNANCE — SUITE');
          y = 48;
        }

        pdf.setTextColor(11, 61, 44);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        pdf.text(`${index + 1}.`, 14, y);
        pdf.setTextColor(38, 42, 39);
        pdf.text(nameLines, 24, y);
        y += nameLines.length * 5;

        if (detailLines.length) {
          pdf.setTextColor(92, 92, 88);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(9);
          pdf.text(detailLines, 24, y);
          y += detailLines.length * 5;
        }

        y += 4;
        this.tracerSeparateur(pdf, y);
        y += 7;
      });
    }

    const conseils = ordonnance?.conseils || ordonnance?.commentaire;
    if (conseils) {
      const conseilLines = pdf.splitTextToSize(
        String(conseils),
        pageWidth - 48
      ) as string[];
      if (y + 10 + conseilLines.length * 5 > 246) {
        pdf.addPage();
        this.ajouterEnteteSuite(pdf, 'ORDONNANCE — SUITE');
        y = 48;
      }

      pdf.setTextColor(38, 42, 39);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9);
      pdf.text('Conseils :', 14, y);
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(92, 92, 88);
      pdf.text(conseilLines, 34, y);
      y += Math.max(8, conseilLines.length * 5 + 4);
    }

    this.ajouterSignatureEtPied(pdf, medecin, y);
    return pdf;
  }


  // =========================================================
  // =========================================================
  // PDF EXAMEN
  // =========================================================
  // =========================================================

  telechargerExamen(
    examen: any
  ): void {

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const pdf = this.genererPdfExamen(examen);
    pdf.save(`examen-${this.nettoyerNomFichier(this.getNomPatient())}.pdf`);
  }

  previsualiserExamen(examen: any): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.ouvrirApercu(this.genererPdfExamen(examen), 'Aperçu de la demande d’examen');
  }

  private genererPdfExamen(examen: any): jsPDF {
    const pdf =
      new jsPDF();
    const pageWidth =
      pdf.internal.pageSize.getWidth();
    const patient = this.patientConnecte;
    const medecin = this.getMedecin(examen);
    const date =
      this.formatDate(
        examen?.createdAt ||
        examen?.date
      );
    const header = this.ajouterEnteteDocument(
      pdf,
      "DEMANDE D'EXAMEN",
      examen,
      patient,
      medecin,
      date
    );
    let y = header.contentY;

    pdf.setTextColor(142, 142, 132);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.text('EXAMENS DEMANDÉS', 14, y);
    y += 9;

    pdf.setDrawColor(11, 61, 44);
    pdf.setLineWidth(0.35);
    pdf.roundedRect(14, y - 4, 5, 5, 0.8, 0.8, 'S');
    pdf.setTextColor(38, 42, 39);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text(
      pdf.splitTextToSize(this.getLibelleExamen(examen), pageWidth - 38),
      24,
      y
    );
    y += 8;

    const type = examen?.type || 'Examen médical';
    const priority = examen?.priorite || examen?.urgence || 'Non précisée';
    const laboratory =
      examen?.laboratoire || examen?.labo || examen?.centre || 'Non renseigné';
    const description = examen?.contexteClinique || examen?.note ||
      examen?.notes || examen?.commentaire;
    const result = examen?.resultat || examen?.resultats;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(92, 92, 88);
    pdf.text(`${type} · Priorité : ${priority}`, 24, y);
    y += 7;
    this.tracerSeparateur(pdf, y);
    y += 9;

    const infoColumnWidth = (pageWidth - 34) / 2;
    this.ajouterChamp(pdf, 'URGENCE', priority, 14, y);
    this.ajouterChamp(pdf, 'LABORATOIRE', laboratory, 14 + infoColumnWidth, y);
    y += 17;

    if (description) {
      y = this.ajouterBlocTexte(pdf, 'RENSEIGNEMENTS CLINIQUES', String(description), y);
    }
    if (result) {
      y = this.ajouterBlocTexte(pdf, 'RÉSULTAT', String(result), y);
    }

    this.ajouterSignatureEtPied(pdf, medecin, y);
    return pdf;
  }

  fermerApercu(): void {
    this.libererDocumentPreview();
    this.documentPreviewUrl = null;
    this.documentPreviewTitle = '';
  }

  private ouvrirApercu(pdf: jsPDF, title: string): void {
    this.libererDocumentPreview();
    this.documentPreviewObjectUrl = URL.createObjectURL(pdf.output('blob'));
    this.documentPreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
      this.documentPreviewObjectUrl
    );
    this.documentPreviewTitle = title;
  }

  private libererDocumentPreview(): void {
    if (this.documentPreviewObjectUrl) {
      URL.revokeObjectURL(this.documentPreviewObjectUrl);
      this.documentPreviewObjectUrl = null;
    }
  }


  // =========================================================
  // PIED DE PAGE PDF
  // =========================================================

  private ajouterEnteteDocument(
    pdf: jsPDF,
    title: string,
    document: any,
    patient: any,
    doctor: any,
    date: string
  ): { contentY: number } {
    const pageWidth = pdf.internal.pageSize.getWidth();
    const left = 14;
    const right = pageWidth - 14;
    const patientName = `${patient?.prenom || ''} ${patient?.nom || ''}`.trim() || 'Patient';
    const doctorName = this.getNomMedecin(document);
    const specialty = doctor?.specialite || doctor?.specialty || doctor?.specialiteMedecin;
    const birthDate = patient?.dateNaissance || patient?.date_naissance || patient?.birthDate;
    const patientMeta = [
      birthDate ? `Né(e) le ${this.formatDate(birthDate)} · ${this.getAge(birthDate)} ans` : '',
      patient?.sexe || ''
    ].filter(Boolean).join(' · ');
    const allergies = this.formatAllergies(patient?.allergies || patient?.allergie);
    const allergyLines = allergies && allergies.toLowerCase() !== 'aucune'
      ? pdf.splitTextToSize(`Allergie : ${allergies}`, 80) as string[]
      : [];
    const documentId = document?._id || document?.id;

    pdf.setFillColor(11, 61, 44);
    pdf.circle(left + 7, 17, 7, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(8);
    pdf.text('CH', left + 7, 18, { align: 'center' });

    pdf.setTextColor(11, 61, 44);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(13);
    pdf.text('ClinicHub', left + 18, 16);
    pdf.setTextColor(112, 112, 105);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.text('Espace patient', left + 18, 20);

    pdf.setTextColor(11, 61, 44);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.text(title, right, 15, { align: 'right' });
    if (documentId) {
      pdf.setTextColor(112, 112, 105);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.text(`N° ${String(documentId).slice(-12).toUpperCase()}`, right, 20, { align: 'right' });
    }

    pdf.setDrawColor(11, 61, 44);
    pdf.setLineWidth(0.7);
    pdf.line(left, 27, right, 27);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor(142, 142, 132);
    pdf.text(title === 'ORDONNANCE' ? 'MÉDECIN' : 'PRESCRIPTEUR', left, 36);
    pdf.text('PATIENT', right, 36, { align: 'right' });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(38, 42, 39);
    pdf.text(doctorName, left, 42);
    pdf.text(patientName, right, 42, { align: 'right' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(92, 92, 88);
    if (specialty) pdf.text(String(specialty), left, 47);
    if (patientMeta) {
      pdf.text(
        pdf.splitTextToSize(patientMeta, 100),
        right,
        47,
        { align: 'right' }
      );
    }
    if (doctor?.numeroOrdre || doctor?.numeroProfessionnel) {
      pdf.text(`N° ordre : ${doctor.numeroOrdre || doctor.numeroProfessionnel}`, left, 52);
    }
    if (patient?.telephone) pdf.text(`Tél. ${patient.telephone}`, right, 53, { align: 'right' });
    pdf.text(`Émis le ${date}`, left, 60);

    if (allergyLines.length) {
      pdf.setTextColor(185, 28, 28);
      pdf.text(allergyLines, right, 60, { align: 'right' });
    }

    return { contentY: Math.max(72, 60 + allergyLines.length * 3.5 + 5) };
  }

  private ajouterEnteteSuite(pdf: jsPDF, title: string): void {
    const pageWidth = pdf.internal.pageSize.getWidth();
    pdf.setTextColor(11, 61, 44);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('ClinicHub', 14, 18);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.text(title, pageWidth - 14, 18, { align: 'right' });
    pdf.setDrawColor(11, 61, 44);
    pdf.setLineWidth(0.6);
    pdf.line(14, 24, pageWidth - 14, 24);
  }

  private ajouterSignatureEtPied(pdf: jsPDF, doctor: any, contentY: number): void {
    const pageHeight = pdf.internal.pageSize.getHeight();
    const pageWidth = pdf.internal.pageSize.getWidth();

    if (contentY > pageHeight - 58) {
      pdf.addPage();
      this.ajouterEnteteSuite(pdf, 'DOCUMENT MÉDICAL — SUITE');
    }

    pdf.setDrawColor(218, 215, 205);
    pdf.setLineWidth(0.25);
    pdf.line(14, pageHeight - 34, pageWidth - 14, pageHeight - 34);

    pdf.setTextColor(142, 142, 132);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.text('Document généré par ClinicHub', 14, pageHeight - 23);

    const signatureName = this.getNomMedecin({ medecin: doctor });
    pdf.setTextColor(11, 61, 44);
    pdf.setFont('times', 'italic');
    pdf.setFontSize(14);
    pdf.text(signatureName, pageWidth - 20, pageHeight - 26, { align: 'right' });
    pdf.setDrawColor(38, 42, 39);
    pdf.setLineWidth(0.25);
    pdf.line(pageWidth - 73, pageHeight - 23, pageWidth - 14, pageHeight - 23);
    pdf.setTextColor(112, 112, 105);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.text('Signature du médecin', pageWidth - 43.5, pageHeight - 18, { align: 'center' });

    const pageCount = pdf.getNumberOfPages();
    for (let page = 1; page <= pageCount; page++) {
      pdf.setPage(page);
      pdf.setTextColor(142, 142, 132);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.text('ClinicHub · Document médical', 14, pageHeight - 7);
      if (pageCount > 1) {
        pdf.text(`Page ${page} / ${pageCount}`, pageWidth - 14, pageHeight - 7, { align: 'right' });
      }
    }
  }

  private ajouterBlocTexte(pdf: jsPDF, title: string, value: string, startY: number): number {
    const pageHeight = pdf.internal.pageSize.getHeight();
    const pageWidth = pdf.internal.pageSize.getWidth();
    const lines = pdf.splitTextToSize(value, pageWidth - 28) as string[];
    let y = startY;

    pdf.setTextColor(142, 142, 132);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.text(title, 14, y);
    y += 6;

    pdf.setTextColor(70, 70, 66);
    pdf.setFontSize(9);
    while (lines.length) {
      const availableLines = Math.floor((pageHeight - 55 - y) / 5);
      if (availableLines <= 0) {
        pdf.addPage();
        this.ajouterEnteteSuite(pdf, 'DOCUMENT MÉDICAL — SUITE');
        y = 38;
        continue;
      }

      const pageLines = lines.splice(0, availableLines);
      pdf.text(pageLines, 14, y);
      y += pageLines.length * 5 + 8;

      if (lines.length) {
        pdf.addPage();
        this.ajouterEnteteSuite(pdf, 'DOCUMENT MÉDICAL — SUITE');
        y = 38;
      }
    }

    return y;
  }

  private ajouterChamp(pdf: jsPDF, label: string, value: string, x: number, y: number): void {
    pdf.setTextColor(142, 142, 132);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.text(label, x, y);
    pdf.setTextColor(38, 42, 39);
    pdf.setFontSize(8);
    pdf.text(pdf.splitTextToSize(value, 78), x, y + 5);
  }

  private tracerSeparateur(pdf: jsPDF, y: number): void {
    const pageWidth = pdf.internal.pageSize.getWidth();
    pdf.setDrawColor(218, 215, 205);
    pdf.setLineWidth(0.2);
    pdf.line(14, y, pageWidth - 14, y);
  }

  private getAge(dateNaissance: any): number | string {
    const naissance = new Date(dateNaissance);
    if (Number.isNaN(naissance.getTime())) return '';
    const today = new Date();
    let age = today.getFullYear() - naissance.getFullYear();
    if (
      today.getMonth() < naissance.getMonth() ||
      (today.getMonth() === naissance.getMonth() && today.getDate() < naissance.getDate())
    ) age--;
    return age;
  }

  private formatAllergies(allergies: any): string {
    if (!allergies) return '';
    if (Array.isArray(allergies)) {
      return allergies.map((item: any) =>
        typeof item === 'string' ? item : item?.nom || item?.libelle || ''
      ).filter(Boolean).join(', ');
    }
    return String(allergies).trim();
  }


  // =========================================================
  // NETTOYER NOM FICHIER
  // =========================================================

  private nettoyerNomFichier(
    nom: string
  ): string {

    return String(nom || 'patient')

      .normalize('NFD')

      .replace(
        /[\u0300-\u036f]/g,
        ''
      )

      .replace(
        /[^a-zA-Z0-9_-]/g,
        '-'
      )

      .replace(
        /-+/g,
        '-'
      )

      .replace(
        /^-|-$/g,
        ''
      )

      || 'patient';
  }

}