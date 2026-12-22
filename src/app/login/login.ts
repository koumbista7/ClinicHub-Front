import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ChangeDetectorRef } from '@angular/core';
import { AlertService } from '../services/alert.service';
import { AuthService } from '../services/auth.service';
import { LoginResponse } from '../models/auth.model';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './login.html',
  styleUrls: ['./login.css'],
})
export class Login implements OnInit {
  form: any;

  error: string | null = null;
  success: string | null = null;
  isSubmitting = false;
  attempts = 0;
  lockedUntil: number | null = null; // timestamp in ms

  constructor(private fb: FormBuilder, private auth: AuthService, private router: Router, private cdr: ChangeDetectorRef, private alertService: AlertService) {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      motdepasse: ['', [Validators.required, Validators.minLength(6)]],
    });
  }

  ngOnInit(): void {
    const msg = (typeof history !== 'undefined' && (history.state as any)?.success) || null;
    if (msg) {
      this.success = msg;
      this.cdr.detectChanges();
    }

    // load attempts and lock state from sessionStorage
    try {
      const a = sessionStorage.getItem('login_attempts');
      const lu = sessionStorage.getItem('login_lock_until');
      this.attempts = a ? parseInt(a, 10) : 0;
      this.lockedUntil = lu ? parseInt(lu, 10) : null;
      if (this.lockedUntil && Date.now() < this.lockedUntil) {
        this.form.disable();
      } else if (this.lockedUntil && Date.now() >= this.lockedUntil) {
        // lock expired
        this.resetAttempts();
      }
    } catch (e) {
      // ignore storage errors
    }
  }

  submitLogin() {
    if (this.isSubmitting) {
      return;
    }

    this.error = null;
    this.success = null;

    if (this.form.valid) {
      this.isSubmitting = true;
      const { email, motdepasse } = this.form.value as { email: string; motdepasse: string };
      this.auth.login({ email, motdepasse }).subscribe({
        next: (res: LoginResponse) => {
          this.isSubmitting = false;
          if (!res?.accessToken || !res.refreshToken || !res.user) {
            this.error = 'La réponse du serveur est incomplète. Réessayez.';
            this.cdr.detectChanges();
            return;
          }

          this.resetAttempts();
          this.success = 'Connexion réussie.';
          this.cdr.detectChanges();
          this.router.navigate(['/dashboard']).then((navigated) => {
            if (!navigated) {
              this.error = 'Connexion réussie, mais le tableau de bord ne s’est pas ouvert. Réessayez.';
              this.success = null;
              this.cdr.detectChanges();
            }
          }).catch((error: unknown) => {
            console.error('Erreur de redirection après connexion :', error);
            this.error = 'Connexion réussie, mais le tableau de bord ne s’est pas ouvert. Réessayez.';
            this.success = null;
            this.cdr.detectChanges();
          });
        },
        error: (err) => {
          this.isSubmitting = false;
          this.success = null;
          const compteInactif = err?.status === 403;
          this.error = compteInactif
            ? err?.error?.message || 'Votre compte est en attente d’activation. Contactez un administrateur.'
            : err?.error?.message || 'Impossible de se connecter. Vérifiez votre email et votre mot de passe.';
          this.cdr.detectChanges();
          if (!compteInactif) {
            this.incrementAttempts();
          }
        },
      });
    }
  }

  private incrementAttempts() {
    try {
      this.attempts = (this.attempts || 0) + 1;
      sessionStorage.setItem('login_attempts', String(this.attempts));
      if (this.attempts >= 3) {
        // lock for 5 minutes
        const lockMs = 5 * 60 * 1000;
        this.lockedUntil = Date.now() + lockMs;
        sessionStorage.setItem('login_lock_until', String(this.lockedUntil));
        this.form.disable();
        this.alertService.error('Trop de tentatives. Réessayez dans 5 minutes.');
      } else {
        const remaining = 3 - this.attempts;
        this.alertService.error(`Échec de la connexion. Il vous reste ${remaining} tentative(s).`);
      }
    } catch (e) {
      // ignore storage errors
    }
  }

  private resetAttempts() {
    try {
      this.attempts = 0;
      this.lockedUntil = null;
      sessionStorage.removeItem('login_attempts');
      sessionStorage.removeItem('login_lock_until');
      if (this.form && this.form.enabled === false) {
        this.form.enable();
      }
    } catch (e) {
      // ignore
    }
  }

  get isLocked(): boolean {
    return !!(this.lockedUntil && Date.now() < this.lockedUntil);
  }

  get remainingLockSeconds(): number {
    if (!this.lockedUntil) {
      return 0;
    }
    const diff = this.lockedUntil - Date.now();
    return diff > 0 ? Math.ceil(diff / 1000) : 0;
  }

  private shouldForcePasswordChange(response: any): boolean {
    return !!(
      response?.mustChangePassword ||
      response?.forcePasswordChange ||
      response?.forcePasswordReset ||
      response?.passwordExpired ||
      response?.passwordNeedsReset ||
      response?.defaultPassword ||
      response?.changePasswordOnLogin
    );
  }
}
