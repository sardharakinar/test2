import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Api } from '../../core/api.service';
import { errorMessage } from '../../core/notify.service';
import { LoginAppearance } from '../../core/login-appearance.service';

@Component({
  selector: 'jh-forgot',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
  ],
  styleUrl: '../auth-layout.scss',
  host: { '[style.--jh-login-photo]': 'appearance.cssImage()' },
  templateUrl: './forgot.page.html',
})
export class ForgotPage {
  protected appearance = inject(LoginAppearance);
  protected readonly appearanceReady = this.appearance.load();
  private api = inject(Api);
  form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });
  busy = signal(false);
  message = signal<string | null>(null);
  devUrl = signal<string | null>(null);
  error = signal<string | null>(null);

  async submit() {
    this.busy.set(true);
    this.error.set(null);
    try {
      const r = await firstValueFrom(
        this.api.post<{ message: string; devResetUrl?: string }>(
          '/api/auth/forgot-password',
          this.form.getRawValue(),
        ),
      );
      this.message.set(r.message);
      this.devUrl.set(
        r.devResetUrl ? new URL(r.devResetUrl).pathname + new URL(r.devResetUrl).search : null,
      );
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
