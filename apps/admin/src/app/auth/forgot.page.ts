import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Api } from '../core/api.service';
import { errorMessage } from '../core/notify.service';

@Component({
  selector: 'jh-forgot',
  imports: [ReactiveFormsModule, RouterLink, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule],
  styleUrl: './auth-layout.scss',
  template: `
    <section class="art">
      <div class="art-brand">JewelleryHub</div>
      <div><h2>Reset your password</h2><p>We will email you a secure link that is valid for 30 minutes.</p></div>
      <span></span>
    </section>
    <section class="panel">
      <div class="box">
        <h1>Forgot password</h1>
        <p class="lead">Enter the email you sign in with.</p>
        @if (message()) {
          <div class="jh-banner info jh-mb"><mat-icon>mark_email_read</mat-icon> {{ message() }}</div>
          @if (devUrl()) {
            <div class="jh-banner gold jh-mb"><mat-icon>developer_mode</mat-icon><span>Development only: <a [href]="devUrl()">open reset link</a></span></div>
          }
        }
        @if (error()) {
          <div class="jh-banner error jh-mb">{{ error() }}</div>
        }
        <form [formGroup]="form" (ngSubmit)="submit()">
          <mat-form-field><mat-label>Email</mat-label><input matInput type="email" formControlName="email" /></mat-form-field>
          <button mat-flat-button class="submit" [disabled]="busy() || form.invalid">Send reset link</button>
        </form>
        <div class="links"><a routerLink="/login" class="jh-link">Back to sign in</a></div>
      </div>
    </section>
  `,
})
export class ForgotPage {
  private api = inject(Api);
  form = inject(FormBuilder).nonNullable.group({ email: ['', [Validators.required, Validators.email]] });
  busy = signal(false);
  message = signal<string | null>(null);
  devUrl = signal<string | null>(null);
  error = signal<string | null>(null);

  async submit() {
    this.busy.set(true);
    this.error.set(null);
    try {
      const r = await firstValueFrom(this.api.post<{ message: string; devResetUrl?: string }>('/api/auth/forgot-password', this.form.getRawValue()));
      this.message.set(r.message);
      this.devUrl.set(r.devResetUrl ? new URL(r.devResetUrl).pathname + new URL(r.devResetUrl).search : null);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
