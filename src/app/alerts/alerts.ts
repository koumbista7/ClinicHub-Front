import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AlertService, Alert } from '../services/alert.service';

@Component({
  selector: 'app-alerts',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './alerts.html',
  styleUrls: ['./alerts.css'],
})
export class Alerts {
  alerts$ = null as any;

  constructor(private alertService: AlertService) {
    this.alerts$ = this.alertService.alerts$;
  }

  close(id: number) {
    this.alertService.dismiss(id);
  }
}
