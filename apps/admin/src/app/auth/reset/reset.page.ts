import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Api } from '../../core/api.service';
import { Notify, errorMessage } from '../../core/notify.service';
import { LoginAppearance } from '../../core/login-appearance.service';

const match = (g: AbstractControl): ValidationErrors | null =>
  g.get('password')?.value === g.get('confirm')?.value ? null : { mismatch: true };

@Component({
  selector: 'jh-reset',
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
  templateUrl: './reset.page.html',
})
export class ResetPage {
  protected appearance = inject(LoginAppearance);
  protected readonly appearanceReady = this.appearance.load();
  private api = inject(Api);
  private router = inject(Router);
  private notify = inject(Notify);
  token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');
  form = inject(FormBuilder).nonNullable.group(
    {
      password: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.pattern(/(?=.*[A-Za-z])(?=.*\d)/),
        ],
      ],
      confirm: ['', Validators.required],
    },
    { validators: match },
  );
  busy = signal(false);
  error = signal<string | null>(null);

  async submit() {
    this.busy.set(true);
    this.error.set(null);
    try {
      const r = await firstValueFrom(
        this.api.post<{ message: string }>('/api/auth/reset-password', {
          token: this.token,
          password: this.form.value.password,
        }),
      );
      this.notify.success(r.message);
      this.router.navigate(['/login']);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
