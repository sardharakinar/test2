import { Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

@Component({
  selector: 'jh-page-header',
  imports: [MatIconModule],
  template: `
    <div class="jh-page-header">
      <div>
        @if (eyebrow()) {
          <div class="jh-eyebrow">{{ eyebrow() }}</div>
        }
        <h1 class="jh-title">{{ title() }}</h1>
        @if (subtitle()) {
          <p class="jh-subtitle">{{ subtitle() }}</p>
        }
      </div>
      <div class="jh-actions"><ng-content /></div>
    </div>
  `,
})
export class PageHeader {
  title = input.required<string>();
  subtitle = input<string | null>(null);
  eyebrow = input<string | null>(null);
}

@Component({
  selector: 'jh-stat',
  imports: [MatIconModule],
  template: `
    <div class="jh-card jh-stat">
      <div class="jh-stat-top">
        <span class="jh-stat-label">{{ label() }}</span>
        @if (icon()) {
          <mat-icon class="jh-stat-icon">{{ icon() }}</mat-icon>
        }
      </div>
      <div class="jh-stat-value">{{ value() }}</div>
      @if (hint()) {
        <div class="jh-stat-hint">{{ hint() }}</div>
      }
      <ng-content />
    </div>
  `,
})
export class StatCard {
  label = input.required<string>();
  value = input<string | number | null>('—');
  hint = input<string | null>(null);
  icon = input<string | null>(null);
}

const TONES: Record<string, string> = {
  ACTIVE: 'success', PUBLISHED: 'success', IN_STOCK: 'success', COMPLETED: 'success', CONVERTED: 'success', PAID: 'success', VERIFIED: 'success', READY: 'success',
  NEW: 'info', CONTACTED: 'info', IN_PROGRESS: 'info', CONNECTING: 'info', SSL_PENDING: 'info', REQUESTED: 'warning', DEMO_SCHEDULED: 'info',
  DRAFT: 'neutral', CLOSED: 'neutral', CANCELLED: 'neutral', INACTIVE: 'neutral', HIDDEN: 'neutral', NONE: 'neutral', PENDING_SETUP: 'warning', PENDING: 'warning',
  LOW_STOCK: 'warning', PENDING_VERIFICATION: 'warning', EXPIRED: 'warning', ARCHIVED: 'neutral',
  OUT_OF_STOCK: 'error', SUSPENDED: 'error', REJECTED: 'error', FAILED: 'error', VERIFICATION_FAILED: 'error', UNAVAILABLE: 'error', REFUNDED: 'neutral',
};

@Component({
  selector: 'jh-chip',
  template: `<span class="jh-chip" [class]="'jh-chip jh-tone-' + tone()">{{ text() }}</span>`,
})
export class StatusChip {
  status = input<string | null | undefined>('');
  labelText = input<string | null>(null, { alias: 'label' });
  toneOverride = input<string | null>(null, { alias: 'tone' });
  tone = computed(() => this.toneOverride() ?? TONES[this.status() ?? ''] ?? 'neutral');
  text = computed(() => this.labelText() ?? (this.status() ?? '').toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()));
}

@Component({
  selector: 'jh-empty',
  imports: [MatIconModule],
  template: `
    <div class="jh-empty">
      <mat-icon>{{ icon() }}</mat-icon>
      <h3>{{ title() }}</h3>
      @if (text()) {
        <p>{{ text() }}</p>
      }
      <ng-content />
    </div>
  `,
})
export class EmptyState {
  icon = input('inventory_2');
  title = input.required<string>();
  text = input<string | null>(null);
}

@Component({
  selector: 'jh-loading',
  imports: [MatProgressSpinnerModule],
  template: `<div class="jh-loading"><mat-spinner diameter="36" /></div>`,
})
export class Loading {}

@Component({
  selector: 'jh-usage',
  template: `
    <div class="jh-usage">
      <div class="jh-usage-row">
        <span>{{ label() }}</span>
        <span class="jh-muted">{{ usedText() ?? used() }}@if (limitText() !== '') { / {{ limitText() ?? limit() }}}</span>
      </div>
      <div class="jh-bar"><div class="jh-bar-fill" [class.over]="warn() && pct() >= 90" [style.width.%]="pct()"></div></div>
    </div>
  `,
})
export class UsageBar {
  label = input.required<string>();
  used = input(0);
  limit = input(0);
  usedText = input<string | null>(null);
  limitText = input<string | null>(null);
  warn = input(true);
  pct = computed(() => (this.limit() ? Math.min(100, Math.round((this.used() / this.limit()) * 100)) : this.used() ? 100 : 0));
}

@Component({
  selector: 'jh-sparkline',
  template: `
    <svg [attr.viewBox]="'0 0 ' + w + ' ' + h" class="jh-spark" preserveAspectRatio="none">
      <polyline [attr.points]="points()" fill="none" stroke="var(--jh-color-accent)" stroke-width="2" />
    </svg>
  `,
})
export class Sparkline {
  values = input<number[]>([]);
  w = 300;
  h = 60;
  points = computed(() => {
    const v = this.values();
    if (!v.length) return '';
    const max = Math.max(1, ...v);
    return v.map((n, i) => `${(i / Math.max(1, v.length - 1)) * this.w},${this.h - 4 - (n / max) * (this.h - 8)}`).join(' ');
  });
}

export const UI = [PageHeader, StatCard, StatusChip, EmptyState, Loading, UsageBar, Sparkline];
