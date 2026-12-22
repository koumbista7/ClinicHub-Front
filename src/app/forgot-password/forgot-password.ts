import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertService } from '../services/alert.service';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './forgot-password.html',
  styleUrls: ['./forgot-password.css']
})
export class ForgotPassword {
  form: any;

  constructor(private fb: FormBuilder, private auth: AuthService, private alertService: AlertService, private router: Router) {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]]
    });
  }

  submit() {
    if (this.form.valid) {
      const { email } = this.form.value;
      this.auth.forgotPassword(email).subscribe({
        next: () => {
          this.alertService.success('Un email de réinitialisation a été envoyé si l’adresse existe.');
          this.router.navigate(['/login']);
        },
        error: (err) => {
          const msg = err?.error?.message || 'Impossible d’envoyer l’email de réinitialisation.';
          this.alertService.error(msg);
        }
      });
    }
  }

}
