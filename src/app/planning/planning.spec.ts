import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { Planning } from './planning';
import { ConsultationService } from '../services/consultation.service';

describe('Planning', () => {
  let component: Planning;
  let fixture: ComponentFixture<Planning>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Planning],
    }).compileComponents();

    fixture = TestBed.createComponent(Planning);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should allow appointments only on days opened in cabinet settings', () => {
    component.horairesCabinetCharges = true;
    component.horairesCabinetSecretaire = {
      dimanche: { actif: false },
      lundi: {
        actif: true,
        ouverture: '08:00',
        fermeture: '18:00',
        sansPause: true,
      },
    };

    expect(component.erreurHoraireCabinet('2026-11-01', '10:00', 20))
      .toContain('fermé');
    expect(component.erreurHoraireCabinet('2026-11-02', '10:00', 20)).toBe('');
  });

  it('should reject rescheduling during the cabinet lunch break', () => {
    component.horairesCabinetCharges = true;
    component.horairesCabinetSecretaire = {
      lundi: {
        actif: true,
        ouverture: '08:00',
        fermeture: '18:00',
        sansPause: false,
        pauseDebut: '12:00',
        pauseFin: '13:00',
      },
    };
    component.dateReportSecretaire = '2026-11-02';
    component.heureReportSecretaire = '12:30';
    component.rendezVousSelectionneSecretaire = { duree: 30 };

    expect(component.getErreurHoraireReportCabinet()).toContain('pause');
  });

  it('should allow rescheduling outside the cabinet lunch break', () => {
    component.horairesCabinetCharges = true;
    component.horairesCabinetSecretaire = {
      lundi: {
        actif: true,
        ouverture: '08:00',
        fermeture: '18:00',
        sansPause: false,
        pauseDebut: '12:00',
        pauseFin: '13:00',
      },
    };
    component.dateReportSecretaire = '2026-11-02';
    component.heureReportSecretaire = '13:00';
    component.rendezVousSelectionneSecretaire = { duree: 30 };

    expect(component.getErreurHoraireReportCabinet()).toBe('');
  });

  it('should reject appointments outside cabinet opening hours', () => {
    component.horairesCabinetCharges = true;
    component.horairesCabinetSecretaire = {
      lundi: {
        actif: true,
        ouverture: '08:00',
        fermeture: '18:00',
        sansPause: true,
      },
    };

    expect(component.erreurHoraireCabinet('2026-11-02', '18:00', 20))
      .toContain('dehors des horaires');
  });

  it('should display the Friday lunch break from cabinet hours', () => {
    component.horairesCabinetSecretaire = {
      vendredi: {
        actif: true,
        ouverture: '08:00',
        fermeture: '18:00',
        sansPause: false,
        pauseDebut: '12:30',
        pauseFin: '13:30',
      },
    };

    expect(component.getPauseCabinetPourJour('2026-11-06')).toEqual({
      label: 'Pause · 12:30 – 13:30',
      style: { top: '270px', height: '60px' },
    });
  });

  it('should display the Saturday lunch break from cabinet hours', () => {
    component.horairesCabinetSecretaire = {
      samedi: {
        actif: true,
        ouverture: '09:00',
        fermeture: '14:00',
        sansPause: false,
        pauseDebut: '12:00',
        pauseFin: '13:00',
      },
    };

    expect(component.getPauseCabinetPourJour('2026-11-07')).toEqual({
      label: 'Pause · 12:00 – 13:00',
      style: { top: '240px', height: '60px' },
    });
  });

  it('should generate appointment slots from cabinet hours and exclude the lunch break', () => {
    component.medecinId = 'doctor-1';
    component.dateSelectionnee = '2026-11-02';
    component.horairesCabinetCharges = true;
    component.dureeCreneau = 30;
    component.horairesCabinetSecretaire = {
      lundi: {
        actif: true,
        ouverture: '08:00',
        fermeture: '18:00',
        sansPause: false,
        pauseDebut: '12:00',
        pauseFin: '13:00',
      },
    };

    component.chargerCreneauxCabinet();

    expect(component.creneauxCabinetFormulaire).toContain('09:00');
    expect(component.creneauxCabinetFormulaire).not.toContain('12:00');
    expect(component.creneauxCabinetFormulaire).not.toContain('12:30');
    expect(component.creneauxCabinetFormulaire).not.toContain('18:00');
  });

  it('should display separate morning and afternoon slots using cabinet hours', () => {
    component.medecinId = 'doctor-1';
    component.dateSelectionnee = '2026-11-02';
    component.horairesCabinetCharges = true;
    component.dureeCreneau = 20;
    component.horairesCabinetSecretaire = {
      lundi: {
        actif: true,
        ouverture: '08:00',
        fermeture: '19:00',
        sansPause: false,
        pauseDebut: '13:00',
        pauseFin: '14:00',
      },
    };

    component.chargerCreneauxCabinet();

    expect(component.groupesCreneauxCabinetFormulaire).toHaveLength(2);
    expect(component.groupesCreneauxCabinetFormulaire[0].label)
      .toBe('Matin · 08:00–13:00');
    expect(component.groupesCreneauxCabinetFormulaire[0].creneaux[0]).toBe('08:00');
    expect(component.groupesCreneauxCabinetFormulaire[0].creneaux.at(-1)).toBe('12:40');
    expect(component.groupesCreneauxCabinetFormulaire[1].label)
      .toBe('Après-midi · 14:00–19:00');
    expect(component.groupesCreneauxCabinetFormulaire[1].creneaux[0]).toBe('14:00');
    expect(component.groupesCreneauxCabinetFormulaire[1].creneaux.at(-1)).toBe('18:40');
  });

  it('should generate appointment slots directly from cabinet hours', () => {
    component.medecinId = 'doctor-1';
    component.dateSelectionnee = '2026-11-14';
    component.horairesCabinetCharges = true;
    component.horairesCabinetSecretaire = {
      samedi: {
        actif: true,
        ouverture: '08:00',
        fermeture: '14:00',
        sansPause: true,
      },
    };

    component.chargerCreneauxCabinet();

    expect(component.creneauxCabinetFormulaire).toHaveLength(18);
    expect(component.creneauxCabinetFormulaire[0]).toBe('08:00');
    expect(component.creneauxCabinetFormulaire[17]).toBe('13:40');
  });

  it('should load the consultation linked to a patient history appointment', () => {
    const appointment = {
      _id: 'appointment-1',
      patient: 'patient-1',
      medecin: { _id: 'doctor-1' },
      date: '2026-11-02',
      heure: '09:00',
    };
    const consultation = {
      rendezVous: appointment._id,
      patient: 'patient-1',
      medecin: { _id: 'doctor-1' },
      date: '2026-11-02',
      compteRendu: 'Observations cliniques du patient',
    };
    const consultationService = TestBed.inject(ConsultationService);
    vi.spyOn(consultationService, 'findByPatient').mockReturnValue(of([consultation]));
    const displaySpy = vi.spyOn(component, 'afficherCompteRendu');

    component.patientConnecteId = 'patient-1';
    component.afficherCompteRenduRendezVous(appointment);

    expect(consultationService.findByPatient).toHaveBeenCalledWith('patient-1');
    expect(displaySpy).toHaveBeenCalledWith(expect.objectContaining({
      compteRendu: 'Observations cliniques du patient',
      heure: '09:00',
    }));
  });
});
