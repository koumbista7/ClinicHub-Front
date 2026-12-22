import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type AlertType = 'success' | 'error' | 'info';

export interface Alert {
  id: number;
  type: AlertType;
  title?: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class AlertService {
  private counter = 1;
  private alertsSubject = new BehaviorSubject<Alert[]>([]);
  alerts$ = this.alertsSubject.asObservable();

  private get alerts() {
    return this.alertsSubject.getValue();
  }

  private set alerts(next: Alert[]) {
    this.alertsSubject.next(next);
  }

  show(type: AlertType, message: string, title?: string, timeout = 5000) {
    const id = this.counter++;
    const alert: Alert = { id, type, title, message };
    this.alerts = [...this.alerts, alert];
    if (timeout && timeout > 0) {
      setTimeout(() => this.dismiss(id), timeout);
    }
    return id;
  }

  success(message: string, title = 'Succès', timeout = 5000) {
    return this.show('success', message, title, timeout);
  }

  error(message: string, title = 'Erreur', timeout = 5000) {
    return this.show('error', message, title, timeout);
  }

  info(message: string, title = 'Info', timeout = 5000) {
    return this.show('info', message, title, timeout);
  }

  dismiss(id: number) {
    this.alerts = this.alerts.filter((a) => a.id !== id);
  }

  clear() {
    this.alerts = [];
  }
}
