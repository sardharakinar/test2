import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { Session } from '../../core/session.service';
import { errorMessage } from '../../core/notify.service';
import { environment } from '../../../environments/environment';
import { LoginAppearance } from '../../core/login-appearance.service';

@Component({
  selector: 'jh-login',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatCheckboxModule,
  ],
  styleUrl: '../auth-layout.scss',
  host: { '[style.--jh-login-photo]': 'appearance.cssImage()' },
  templateUrl: './login.page.html',
})
export class LoginPage {
  protected appearance = inject(LoginAppearance);
  protected readonly appearanceReady = this.appearance.load();
  private fb = inject(FormBuilder);
  private session = inject(Session);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  prod = environment.production;
  storefrontUrl = environment.storefrontUrl;
  storefrontHost = new URL(environment.storefrontUrl).host;
  year = new Date().getFullYear();
  adminKey = this.route.snapshot.paramMap.get('key') ?? undefined;
  busy = signal(false);
  show = signal(false);
  error = signal<string | null>(null);
  expired = !!this.route.snapshot.queryParamMap.get('expired');
  demoEmails = [
    'owner@surana.demo',
    'admin@surana.demo',
    'surat.manager@surana.demo',
    'mumbai.manager@surana.demo',
    'staff.ahmedabad@surana.demo',
    'owner@abc.demo',
  ];
  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
    remember: [true],
  });

  fill(email: string) {
    this.form.patchValue({ email, password: 'Demo@12345' });
  }

  async submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      const me = await this.session.login(
        this.form.value.email!,
        this.form.value.password!,
        this.adminKey,
        this.form.value.remember !== false,
      );
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      const home = me.user.isSuperAdmin ? '/platform/dashboard' : '/app/dashboard';
      const ok =
        returnUrl &&
        (me.user.isSuperAdmin ? returnUrl.startsWith('/platform') : returnUrl.startsWith('/app'));
      this.router.navigateByUrl(ok ? returnUrl! : home);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
