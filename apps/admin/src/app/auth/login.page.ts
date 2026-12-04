import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Session } from '../core/session.service';
import { errorMessage } from '../core/notify.service';
import { environment } from '../../environments/environment';

@Component({
  selector: 'jh-login',
  imports: [ReactiveFormsModule, RouterLink, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  styleUrl: './auth-layout.scss',
  template: `
    <section class="art">
      <div class="art-brand">JewelleryHub</div>
      <div>
        <h2>Your jewellery business. Your brand. Your website.</h2>
        <p>Manage products, branches, stock and retailer enquiries for every showroom — from one admin.</p>
      </div>
      <p class="jh-subtle" style="color:var(--jh-color-on-dark-subtle)">admin.jewelryhub.com</p>
    </section>
    <section class="panel">
      <div class="box">
        <h1>Sign in</h1>
        <p class="lead">{{ mode() === 'wholesaler' ? 'Wholesaler owners, admins and branch teams' : 'JewelleryHub platform administrators' }}</p>
        <div class="toggle" role="tablist">
          <button type="button" [class.on]="mode() === 'wholesaler'" (click)="mode.set('wholesaler')">Wholesaler</button>
          <button type="button" [class.on]="mode() === 'super'" (click)="mode.set('super')">Super Admin</button>
        </div>
        @if (expired) {
          <div class="jh-banner info jh-mb"><mat-icon>schedule</mat-icon> Your session expired. Please sign in again.</div>
        }
        @if (error()) {
          <div class="jh-banner error jh-mb"><mat-icon>error_outline</mat-icon> {{ error() }}</div>
        }
        <form [formGroup]="form" (ngSubmit)="submit()">
          <mat-form-field>
            <mat-label>Email</mat-label>
            <input matInput type="email" formControlName="email" autocomplete="username" />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <mat-error>Enter a valid email</mat-error>
            }
          </mat-form-field>
          <mat-form-field>
            <mat-label>Password</mat-label>
            <input matInput [type]="show() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" />
            <button mat-icon-button matSuffix type="button" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Hide password' : 'Show password'">
              <mat-icon>{{ show() ? 'visibility_off' : 'visibility' }}</mat-icon>
            </button>
          </mat-form-field>
          <button mat-flat-button class="submit" [disabled]="busy()">
            @if (busy()) {
              <mat-spinner diameter="20" />
            } @else {
              Sign in
            }
          </button>
        </form>
        <div class="links">
          <a routerLink="/forgot-password" class="jh-link">Forgot password?</a>
        </div>
        @if (!prod) {
          <div class="demo">
            <b>Demo accounts</b> (password Demo&#64;12345):<br />
            @if (mode() === 'super') {
              <button type="button" (click)="fill('superadmin@jewelryhub.demo')">superadmin&#64;jewelryhub.demo</button>
            } @else {
              @for (e of demoEmails; track e) {
                <button type="button" (click)="fill(e)">{{ e }}</button><br />
              }
            }
          </div>
        }
      </div>
    </section>
  `,
})
export class LoginPage {
  private fb = inject(FormBuilder);
  private session = inject(Session);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  prod = environment.production;
  mode = signal<'wholesaler' | 'super'>('wholesaler');
  busy = signal(false);
  show = signal(false);
  error = signal<string | null>(null);
  expired = !!this.route.snapshot.queryParamMap.get('expired');
  demoEmails = ['owner@surana.demo', 'admin@surana.demo', 'surat.manager@surana.demo', 'mumbai.manager@surana.demo', 'staff.ahmedabad@surana.demo', 'owner@abc.demo'];
  form = this.fb.nonNullable.group({ email: ['', [Validators.required, Validators.email]], password: ['', Validators.required] });

  fill(email: string) {
    this.form.setValue({ email, password: 'Demo@12345' });
  }

  async submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      const me = await this.session.login(this.form.value.email!, this.form.value.password!);
      if (this.mode() === 'super' && !me.user.isSuperAdmin) {
        this.error.set('This account is not a Super Admin. Use the Wholesaler sign-in.');
        await this.session.logout();
        return;
      }
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      const home = me.user.isSuperAdmin ? '/platform/dashboard' : '/app/dashboard';
      const ok = returnUrl && (me.user.isSuperAdmin ? returnUrl.startsWith('/platform') : returnUrl.startsWith('/app'));
      this.router.navigateByUrl(ok ? returnUrl! : home);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
