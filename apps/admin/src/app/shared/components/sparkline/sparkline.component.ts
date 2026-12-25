import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'jh-sparkline',
  templateUrl: './sparkline.component.html',
})
export class Sparkline {
  values = input<number[]>([]);
  labels = input<string[]>([]);
  w = 300;
  h = 80;
  max = computed(() => Math.max(1, ...this.values()));
  bars = computed(() => {
    const v = this.values();
    if (!v.length) return [];
    const slot = this.w / v.length;
    const gap = Math.min(4, slot * 0.3);
    const top = 8;
    return v.map((n, i) => {
      const height = n ? Math.max(4, (n / this.max()) * (this.h - top)) : 2;
      const label = this.labels()[i];
      return {
        x: i * slot + gap / 2,
        y: this.h - height,
        w: slot - gap,
        h: height,
        n,
        title: `${label ? label + ': ' : ''}${n} ${n === 1 ? 'enquiry' : 'enquiries'}`,
      };
    });
  });
}
