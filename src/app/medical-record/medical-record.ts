import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { AuthService } from '../services/auth.service';
import { PatientService } from '../services/patient.service';
import { ConsultationService } from '../services/consultation.service';

@Component({
  selector: 'app-medical-record',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './medical-record.html',
  styleUrls: ['./medical-record.css']
})
export class MedicalRecord implements OnInit {
  patient: any = null;
  consultations: any[] = [];
  isLoading = true;

  constructor(
    private authService: AuthService,
    private patientService: PatientService,
    private consultationService: ConsultationService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.chargerDossier();
    }
  }

  private chargerDossier(): void {
    const utilisateur = this.authService.getCurrentUser();
    const userId = utilisateur?._id || utilisateur?.id || utilisateur?.authId || '';
    const email = String(utilisateur?.email || '').trim().toLowerCase();

    this.patientService.getPatients().subscribe({
      next: (patients: any[]) => {
        this.patient = patients.find((patient: any) => {
          const ids = [
            patient?._id,
            patient?.id,
            patient?.userId,
            patient?.authId,
            patient?.utilisateurId,
            patient?.user?._id,
            patient?.user?.id
          ];
          const patientEmail = String(patient?.email || patient?.user?.email || '').trim().toLowerCase();
          return ids.some((id: any) => id && String(id) === String(userId)) ||
            (!!email && patientEmail === email);
        });

        const patientId = this.patient?._id || this.patient?.id || '';
        if (!patientId) {
          this.isLoading = false;
          return;
        }

        this.consultationService.findByPatient(patientId).subscribe({
          next: (response: any) => {
            this.consultations = this.extraireListe(response).sort(
              (a: any, b: any) => this.dateConsultation(b).getTime() - this.dateConsultation(a).getTime()
            );
            this.isLoading = false;
          },
          error: () => {
            this.isLoading = false;
          }
        });
      },
      error: () => {
        this.isLoading = false;
      }
    });
  }

  private extraireListe(response: any): any[] {
    if (Array.isArray(response)) {
      return response;
    }
    return response?.data || response?.consultations || [];
  }

  private dateConsultation(consultation: any): Date {
    return new Date(`${consultation?.date || ''}T${consultation?.heure || '00:00'}`);
  }

  get allergies(): string {
    const valeurs = this.patient?.allergies || this.patient?.allergie || [];
    if (Array.isArray(valeurs)) {
      return valeurs.map((item: any) => typeof item === 'string' ? item : item?.nom || item?.libelle || '').filter(Boolean).join(', ') || 'Aucune allergie déclarée';
    }
    return String(valeurs || 'Aucune allergie déclarée');
  }

  get antecedents(): string {
    const antecedents = this.patient?.antecedents || this.patient?.antecedent;
    if (Array.isArray(antecedents)) {
      return antecedents.map((item: any) => typeof item === 'string' ? item : item?.nom || item?.libelle || '').filter(Boolean).join(', ') || 'Aucun antécédent déclaré';
    }
    return String(antecedents || 'Aucun antécédent déclaré');
  }

  get traitements(): string {
    const traitements = this.patient?.traitements || this.patient?.traitement;
    if (Array.isArray(traitements)) {
      return traitements.map((item: any) => typeof item === 'string' ? item : item?.nom || item?.libelle || '').filter(Boolean).join(', ') || 'Aucun traitement déclaré';
    }
    return String(traitements || 'Aucun traitement déclaré');
  }

  get medecinTraitant(): string {
    const medecin = this.patient?.medecinTraitant || this.patient?.medecin || this.patient?.doctor;
    if (medecin && typeof medecin === 'object') {
      const nom = `${medecin?.prenom || ''} ${medecin?.nom || ''}`.trim();
      return nom ? `Dr ${nom}` : medecin?.name || 'Non renseigné';
    }
    return String(this.patient?.medecinTraitantNom || this.patient?.medecinNom || medecin || 'Non renseigné');
  }

  get groupeSanguin(): string {
    return this.patient?.groupeSanguin || this.patient?.groupe_sanguin || 'Non renseigné';
  }

  get taillePoids(): string {
    const taille = this.patient?.taille || this.patient?.height;
    const poids = this.patient?.poids || this.patient?.weight;
    if (!taille && !poids) {
      return 'Non renseigné';
    }
    return `${taille || '--'}${taille ? ' m' : ''} / ${poids || '--'}${poids ? ' kg' : ''}`;
  }

  getNomMedecin(consultation: any): string {
    const medecin = consultation?.medecin;
    if (medecin && typeof medecin === 'object') {
      return `Dr ${medecin?.prenom || ''} ${medecin?.nom || ''}`.trim();
    }
    return consultation?.medecinNom || 'Médecin';
  }

  getMotif(consultation: any): string {
    return consultation?.motif || consultation?.type || 'Consultation médicale';
  }

  getDiagnostic(consultation: any): string {
    const diagnostic = consultation?.diagnostic;
    if (Array.isArray(diagnostic)) {
      return diagnostic.map((item: any) => typeof item === 'string' ? item : item?.nom || item?.libelle || '').filter(Boolean).join(', ');
    }
    return diagnostic || consultation?.compteRendu || 'Diagnostic non renseigné';
  }

  formatDate(date: any): string {
    const valeur = new Date(date);
    return Number.isNaN(valeur.getTime()) ? 'Date non précisée' : valeur.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }
}
