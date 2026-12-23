import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'jh-stat',
  imports: [MatIconModule],
  templateUrl: './stat-card.component.html',
})
export class StatCard {
  label = input.required<string>();
  value = input<string | number | null>('—');
  hint = input<string | null>(null);
  icon = input<string | null>(null);
}
