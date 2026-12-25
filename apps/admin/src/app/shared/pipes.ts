import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'inr' })
export class InrPipe implements PipeTransform {
  transform(v: number | null | undefined, empty = '—'): string {
    if (v === null || v === undefined || Number.isNaN(v)) return empty;
    return '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }
}

@Pipe({ name: 'bytes' })
export class BytesPipe implements PipeTransform {
  transform(v: number | null | undefined): string {
    if (!v) return '0 MB';
    if (v < 1024 * 1024) return `${(v / 1024).toFixed(0)} KB`;
    if (v < 1024 * 1024 * 1024) return `${(v / 1024 / 1024).toFixed(1)} MB`;
    return `${(v / 1024 / 1024 / 1024).toFixed(2)} GB`;
  }
}

@Pipe({ name: 'label' })
export class LabelPipe implements PipeTransform {
  transform(v: string | null | undefined): string {
    if (!v) return '';
    return v
      .toLowerCase()
      .split(/[_\s.]+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }
}

const ACTIONS: Record<string, string> = {
  'auth.login': 'Signed in',
  'auth.logout': 'Signed out',
  'auth.password_reset': 'Password reset',
  'auth.password_changed': 'Password changed',
};

@Pipe({ name: 'action' })
export class ActionPipe implements PipeTransform {
  transform(code: string | null | undefined): string {
    if (!code) return '';
    const known = ACTIONS[code];
    if (known) return known;
    const text = code.replace(/[._]+/g, ' ').trim().toLowerCase();
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
}

@Pipe({ name: 'ago' })
export class AgoPipe implements PipeTransform {
  transform(v: string | Date | null | undefined): string {
    if (!v) return '—';
    const d = new Date(v).getTime();
    const s = Math.round((Date.now() - d) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
    return new Date(v).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
}

export const PIPES = [InrPipe, BytesPipe, LabelPipe, ActionPipe, AgoPipe];
