import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrls: ['./login.css'],
})
export class Login {
  form: any;

  error: string | null = null;
  success: string | null = null;

  constructor(private fb: FormBuilder, private auth: AuthService, private router: Router) {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      motdepasse: ['', [Validators.required, Validators.minLength(6)]],
    });
  }

  submitLogin() {
    this.error = null;
    this.success = null;

    if (this.form.valid) {
      const { email, motdepasse } = this.form.value as { email: string; motdepasse: string };
      this.auth.login({ email, motdepasse }).subscribe({
        next: () => {
          this.error = null;
          this.success = 'Connexion réussie.';
          this.router.navigate(['/dashboard']);
        },
        error: (err) => {
          this.success = null;
          this.error = err?.error?.message || 'Impossible de se connecter';
        },
      });
    }
  }
}
