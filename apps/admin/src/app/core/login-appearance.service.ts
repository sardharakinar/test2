import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Api } from './api.service';

export const DEFAULT_LOGIN_IMAGE = '/login-photo.webp';

@Injectable({ providedIn: 'root' })
export class LoginAppearance {
  private api = inject(Api);
  private loading: Promise<void> | null = null;
  readonly customUrl = signal<string | null>(null);
  readonly loaded = signal(false);
  readonly imageUrl = computed(() => this.customUrl() ?? DEFAULT_LOGIN_IMAGE);
  readonly cssImage = computed(() => (this.loaded() ? `url("${this.imageUrl()}")` : 'none'));

  load(force = false) {
    if (this.loading && !force) return this.loading;
    this.loading = firstValueFrom(
      this.api.get<{ loginImageUrl: string | null }>('/api/public/login-appearance'),
    )
      .then((r) => this.customUrl.set(r.loginImageUrl))
      .catch(() => this.customUrl.set(null))
      .finally(() => this.loaded.set(true));
    return this.loading;
  }

  set(url: string | null) {
    this.customUrl.set(url);
    this.loaded.set(true);
  }
}
