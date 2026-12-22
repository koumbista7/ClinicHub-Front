import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  NotificationDeliveryRecord,
  NotificationEvent,
  NotificationPreferenceUpdate,
  NotificationPreferences,
  NotificationService,
} from '../services/notification.service';

@Component({
  selector: 'app-notification-preferences',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './notification-preferences.html',
  styleUrl: './notification-preferences.css',
})
export class NotificationPreferencesPage implements OnInit {
  preferences: NotificationPreferences | null = null;
  deliveryHistory: NotificationDeliveryRecord[] = [];
  loading = true;
  saving = false;
  errorMessage = '';
  successMessage = '';

  private readonly eventLabels: Record<NotificationEvent, string> = {
    APPOINTMENT_PENDING: 'Nouveau rendez-vous en attente',
    APPOINTMENT_CONFIRMED: 'Rendez-vous confirmé',
    APPOINTMENT_CHANGED: 'Rendez-vous déplacé',
    APPOINTMENT_CANCELLED: 'Rendez-vous annulé',
    APPOINTMENT_REMINDER: 'Rappels de rendez-vous',
    PRESCRIPTION_AVAILABLE: 'Ordonnance disponible',
    EXAM_RESULT_AVAILABLE: 'Résultat d’examen disponible',
    INVOICE_PENDING: 'Facture en attente',
    ACCOUNT_CREATED: 'Création de compte',
    PASSWORD_RESET: 'Réinitialisation du mot de passe',
    DELIVERY_FAILURE: 'Échec d’envoi à signaler',
  };

  constructor(
    private readonly notificationService: NotificationService,
    @Inject(PLATFORM_ID) private readonly platformId: object,
  ) {}

  ngOnInit() {
    if (!isPlatformBrowser(this.platformId)) return;
    this.loading = true;
    this.notificationService.getPreferences().subscribe({
      next: (preferences) => {
        this.preferences = preferences;
        this.loadHistory();
        this.loading = false;
      },
      error: () => {
        this.errorMessage = 'Impossible de charger vos préférences.';
        this.loading = false;
      },
    });
  }

  labelFor(event: NotificationEvent): string {
    return this.eventLabels[event] ?? event;
  }

  canToggleEvent(event: NotificationEvent): boolean {
    return event !== 'ACCOUNT_CREATED' && event !== 'PASSWORD_RESET';
  }

  isEventEnabled(event: NotificationEvent): boolean {
    return this.preferences?.enabledEvents.includes(event) ?? false;
  }

  toggleEvent(event: NotificationEvent, change: Event) {
    if (!this.preferences) return;
    const enabled = (change.target as HTMLInputElement).checked;
    this.preferences.enabledEvents = enabled
      ? [...this.preferences.enabledEvents, event]
      : this.preferences.enabledEvents.filter((value) => value !== event);
  }

  toggleReminder(offset: number, change: Event) {
    if (!this.preferences) return;
    const enabled = (change.target as HTMLInputElement).checked;
    this.preferences.reminderOffsetsHours = enabled
      ? [...new Set([...this.preferences.reminderOffsetsHours, offset])].sort((a, b) => b - a)
      : this.preferences.reminderOffsetsHours.filter((value) => value !== offset);
  }

  isReminderEnabled(offset: number): boolean {
    return this.preferences?.reminderOffsetsHours.includes(offset) ?? false;
  }

  save() {
    if (!this.preferences) return;
    this.saving = true;
    this.errorMessage = '';
    this.successMessage = '';

    const update: NotificationPreferenceUpdate = {
      enabledEvents: this.preferences.enabledEvents,
      reminderOffsetsHours: this.preferences.reminderOffsetsHours,
      inAppEnabled: this.preferences.inAppEnabled,
      emailEnabled: this.preferences.emailEnabled,
    };

    this.notificationService.updatePreferences(update).subscribe({
      next: (saved) => {
        this.preferences = { ...this.preferences!, ...saved };
        this.successMessage = 'Vos préférences ont été enregistrées.';
        this.saving = false;
      },
      error: () => {
        this.errorMessage = 'L’enregistrement a échoué. Réessayez.';
        this.saving = false;
      },
    });
  }

  private loadHistory() {
    this.notificationService.getDeliveryHistory().subscribe({
      next: (history) => this.deliveryHistory = history,
      error: () => this.errorMessage = 'L’historique des envois est indisponible.',
    });
  }
}
