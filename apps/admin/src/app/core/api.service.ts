import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

type Query = Record<string, string | number | boolean | null | undefined>;

function toParams(q?: Query) {
  let p = new HttpParams();
  if (q)
    for (const [k, v] of Object.entries(q))
      if (v !== null && v !== undefined && v !== '') p = p.set(k, String(v));
  return p;
}

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  readonly base = environment.apiBaseUrl;

  get<T = any>(path: string, query?: Query): Observable<T> {
    return this.http.get<T>(this.base + path, { params: toParams(query) });
  }
  post<T = any>(path: string, body: unknown = {}): Observable<T> {
    return this.http.post<T>(this.base + path, body);
  }
  put<T = any>(path: string, body: unknown = {}): Observable<T> {
    return this.http.put<T>(this.base + path, body);
  }
  patch<T = any>(path: string, body: unknown = {}): Observable<T> {
    return this.http.patch<T>(this.base + path, body);
  }
  delete<T = any>(path: string): Observable<T> {
    return this.http.delete<T>(this.base + path);
  }
  blob(path: string, query?: Query): Observable<Blob> {
    return this.http.get(this.base + path, { params: toParams(query), responseType: 'blob' });
  }
  postRaw<T = any>(path: string, body: Blob, contentType: string): Observable<T> {
    return this.http.post<T>(this.base + path, body, { headers: { 'Content-Type': contentType } });
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
