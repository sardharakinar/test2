import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'jh-usage',
  templateUrl: './usage-bar.component.html',
})
export class UsageBar {
  label = input.required<string>();
  used = input(0);
  limit = input(0);
  usedText = input<string | null>(null);
  limitText = input<string | null>(null);
  warn = input(true);
  pct = computed(() =>
    this.limit()
      ? Math.min(100, Math.round((this.used() / this.limit()) * 100))
      : this.used()
        ? 100
        : 0,
  );
}
