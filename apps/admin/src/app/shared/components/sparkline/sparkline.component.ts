import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'jh-sparkline',
  templateUrl: './sparkline.component.html',
})
export class Sparkline {
  values = input<number[]>([]);
  w = 300;
  h = 60;
  points = computed(() => {
    const v = this.values();
    if (!v.length) return '';
    const max = Math.max(1, ...v);
    return v
      .map(
        (n, i) =>
          `${(i / Math.max(1, v.length - 1)) * this.w},${this.h - 4 - (n / max) * (this.h - 8)}`,
      )
      .join(' ');
  });
}
