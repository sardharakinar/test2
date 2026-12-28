import { Component, computed, input } from '@angular/core';

const TONES: Record<string, string> = {
  ACTIVE: 'success',
  PUBLISHED: 'success',
  IN_STOCK: 'success',
  COMPLETED: 'success',
  CONVERTED: 'success',
  PAID: 'success',
  VERIFIED: 'success',
  READY: 'success',
  NEW: 'info',
  CONTACTED: 'info',
  IN_PROGRESS: 'info',
  CONNECTING: 'info',
  SSL_PENDING: 'info',
  REQUESTED: 'warning',
  DEMO_SCHEDULED: 'info',
  DRAFT: 'neutral',
  CLOSED: 'neutral',
  CANCELLED: 'neutral',
  INACTIVE: 'neutral',
  HIDDEN: 'neutral',
  NONE: 'neutral',
  PENDING_SETUP: 'warning',
  PENDING: 'warning',
  LOW_STOCK: 'warning',
  PENDING_VERIFICATION: 'warning',
  EXPIRED: 'warning',
  ARCHIVED: 'neutral',
  OUT_OF_STOCK: 'error',
  SUSPENDED: 'error',
  REJECTED: 'error',
  FAILED: 'error',
  VERIFICATION_FAILED: 'error',
  UNAVAILABLE: 'error',
  REFUNDED: 'neutral',
};

const LABELS: Record<string, string> = { ARCHIVED: 'Deactivated' };

@Component({
  selector: 'jh-chip',
  templateUrl: './status-chip.component.html',
})
export class StatusChip {
  status = input<string | null | undefined>('');
  labelText = input<string | null>(null, { alias: 'label' });
  toneOverride = input<string | null>(null, { alias: 'tone' });
  tone = computed(() => this.toneOverride() ?? TONES[this.status() ?? ''] ?? 'neutral');
  text = computed(
    () =>
      this.labelText() ??
      LABELS[this.status() ?? ''] ??
      (this.status() ?? '')
        .toLowerCase()
        .replace(/_/g, ' ')
        .replace(/^\w/, (c) => c.toUpperCase()),
  );
}
