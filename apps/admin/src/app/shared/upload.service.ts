import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { firstValueFrom, filter, tap } from 'rxjs';
import { Api } from '../core/api.service';

export interface UploadOptions {
  purpose: 'PRODUCT' | 'CATALOGUE_COVER' | 'CATALOGUE_PDF' | 'TENANT_LOGO' | 'CATEGORY';
  productId?: string;
  catalogueId?: string;
  altText?: string;
  onProgress?: (pct: number) => void;
}

export const ACCEPT = {
  image: 'image/jpeg,image/png,image/webp,image/avif',
  media: 'image/jpeg,image/png,image/webp,image/avif,video/mp4',
  pdf: 'application/pdf',
};

@Injectable({ providedIn: 'root' })
export class Uploader {
  private api = inject(Api);
  private http = inject(HttpClient);

  async upload(file: File, opts: UploadOptions) {
    const auth = await firstValueFrom(
      this.api.post<{
        mediaId: string;
        upload: { url: string; method: 'PUT'; headers: Record<string, string> };
      }>('/api/admin/media/upload-url', {
        purpose: opts.purpose,
        mimeType: file.type,
        sizeBytes: file.size,
        fileName: file.name,
        productId: opts.productId,
        catalogueId: opts.catalogueId,
        altText: opts.altText,
      }),
    );
    let url = auth.upload.url;
    try {
      const u = new URL(url, location.origin);
      if (u.pathname.startsWith('/api/media/local-upload') && u.origin !== location.origin)
        url = u.pathname + u.search;
    } catch {}
    await firstValueFrom(
      this.http
        .put(url, file, { headers: auth.upload.headers, reportProgress: true, observe: 'events' })
        .pipe(
          tap((e) => {
            if (e.type === HttpEventType.UploadProgress && e.total)
              opts.onProgress?.(Math.round((e.loaded / e.total) * 100));
          }),
          filter((e) => e.type === HttpEventType.Response),
        ),
    );
    return firstValueFrom(this.api.post<any>(`/api/admin/media/${auth.mediaId}/confirm`));
  }
}
