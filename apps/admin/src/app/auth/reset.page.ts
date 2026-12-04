import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Api } from '../core/api.service';
import { Notify, errorMessage } from '../core/notify.service';

const match = (g: AbstractControl): ValidationErrors | null => (g.get('password')?.value === g.get('confirm')?.value ? null : { mismatch: true });

@Component({
  selector: 'jh-reset',
  imports: [ReactiveFormsModule, RouterLink, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule],
  styleUrl: './auth-layout.scss',
  template: `
    <section class="art"><div class="art-brand">JewelleryHub</div><div><h2>Choose a new password</h2><p>At least 8 characters with a letter and a number.</p></div><span></span></section>
    <section class="panel">
      <div class="box">
        <h1>Reset password</h1>
        @if (!token) {
          <div class="jh-banner error">This reset link is missing its token. Request a new link.</div>
        } @else {
          @if (error()) {
            <div class="jh-banner error jh-mb">{{ error() }}</div>
          }
          <form [formGroup]="form" (ngSubmit)="submit()">
            <mat-form-field><mat-label>New password</mat-label><input matInput type="password" formControlName="password" autocomplete="new-password" /></mat-form-field>
            <mat-form-field><mat-label>Confirm password</mat-label><input matInput type="password" formControlName="confirm" autocomplete="new-password" /></mat-form-field>
            @if (form.errors?.['mismatch'] && form.controls.confirm.touched) {
              <div class="jh-banner warning jh-mb">Passwords do not match</div>
            }
            <button mat-flat-button class="submit" [disabled]="busy() || form.invalid">Update password</button>
          </form>
        }
        <div class="links"><a routerLink="/forgot-password" class="jh-link">Request a new link</a><a routerLink="/login" class="jh-link">Sign in</a></div>
      </div>
    </section>
  `,
})
export class ResetPage {
  private api = inject(Api);
  private router = inject(Router);
  private notify = inject(Notify);
  token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');
  form = inject(FormBuilder).nonNullable.group(
    { password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/(?=.*[A-Za-z])(?=.*\d)/)]], confirm: ['', Validators.required] },
    { validators: match },
  );
  busy = signal(false);
  error = signal<string | null>(null);

  async submit() {
    this.busy.set(true);
    this.error.set(null);
    try {
      const r = await firstValueFrom(this.api.post<{ message: string }>('/api/auth/reset-password', { token: this.token, password: this.form.value.password }));
      this.notify.success(r.message);
      this.router.navigate(['/login']);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
