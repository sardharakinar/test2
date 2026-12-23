import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'jh-empty',
  imports: [MatIconModule],
  templateUrl: './empty-state.component.html',
})
export class EmptyState {
  icon = input('inventory_2');
  title = input.required<string>();
  text = input<string | null>(null);
}
