import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

const UPGRADE_CODES = new Set([
  'PLAN_LIMIT_REACHED',
  'PLAN_FEATURE_UNAVAILABLE',
  'SUBSCRIPTION_INACTIVE',
]);

export function errorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as { error?: { message?: string } } | null;
    if (body?.error?.message) return body.error.message;
    if (err.status === 0) return 'Cannot reach the server. Check your connection and try again.';
    return `Request failed (${err.status})`;
  }
  return (err as Error)?.message ?? 'Something went wrong';
}

export function errorCode(err: unknown): string | null {
  if (err instanceof HttpErrorResponse)
    return (err.error as { error?: { code?: string } } | null)?.error?.code ?? null;
  return null;
}

@Injectable({ providedIn: 'root' })
export class Notify {
  private snack = inject(MatSnackBar);
  private router = inject(Router);

  success(message: string) {
    this.snack.open(message, 'OK', { duration: 3500, panelClass: 'jh-snack-success' });
  }

  info(message: string) {
    this.snack.open(message, 'OK', { duration: 4000 });
  }

  error(err: unknown) {
    const code = errorCode(err);
    const message = errorMessage(err);
    if (code && UPGRADE_CODES.has(code)) {
      const ref = this.snack.open(message, 'View plans', {
        duration: 10000,
        panelClass: 'jh-snack-upgrade',
      });
      ref.onAction().subscribe(() => this.router.navigate(['/app/subscription']));
      return;
    }
    this.snack.open(message, 'Dismiss', { duration: 6000, panelClass: 'jh-snack-error' });
  }
}
