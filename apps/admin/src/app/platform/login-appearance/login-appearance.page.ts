import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Confirm } from '../../shared/confirm-dialog/confirm.service';
import { DEFAULT_LOGIN_IMAGE, LoginAppearance } from '../../core/login-appearance.service';
import { environment } from '../../../environments/environment';

interface Appearance {
  loginImageUrl: string | null;
  width: number | null;
  height: number | null;
  updatedAt: string | null;
}

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const MAX_BYTES = 8 * 1024 * 1024;

@Component({
  selector: 'jh-login-appearance',
  imports: [KIT, DatePipe],
  styleUrl: './login-appearance.page.scss',
  templateUrl: './login-appearance.page.html',
})
export class LoginAppearancePage implements OnInit {
  private api = inject(Api);
  private http = inject(HttpClient);
  private notify = inject(Notify);
  private confirm = inject(Confirm);
  private appearance = inject(LoginAppearance);
  readonly defaultImage = DEFAULT_LOGIN_IMAGE;
  readonly accept = ACCEPT.join(',');
  readonly loginUrl = '/login';
  data = signal<Appearance | null>(null);
  busy = signal(false);

  async ngOnInit() {
    try {
      this.data.set(
        await firstValueFrom(this.api.get<Appearance>('/api/admin/platform/appearance')),
      );
    } catch (err) {
      this.notify.error(err);
    }
  }

  async upload(input: HTMLInputElement) {
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    if (!ACCEPT.includes(f.type)) return this.notify.info('Use a JPEG, PNG, WebP or AVIF image.');
    if (f.size > MAX_BYTES) return this.notify.info('File is too large. Maximum size is 8 MB.');
    this.busy.set(true);
    try {
      const res = await firstValueFrom(
        this.http.put<Appearance>(
          environment.apiBaseUrl + '/api/admin/platform/appearance/login-image',
          f,
          { headers: { 'Content-Type': f.type } },
        ),
      );
      this.data.set(res);
      this.appearance.set(res.loginImageUrl);
      this.notify.success('Login picture updated.');
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  async remove() {
    const ok = await this.confirm.ask({
      title: 'Use built-in picture?',
      message:
        'Your uploaded picture will be deleted and the built-in jewellery picture will show on the sign-in page.',
      confirmText: 'Use built-in picture',
    });
    if (!ok) return;
    this.busy.set(true);
    try {
      const res = await firstValueFrom(
        this.api.delete<Appearance>('/api/admin/platform/appearance/login-image'),
      );
      this.data.set(res);
      this.appearance.set(null);
      this.notify.success('Built-in picture restored.');
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
