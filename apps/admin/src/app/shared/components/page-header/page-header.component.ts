import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'jh-page-header',
  imports: [MatIconModule],
  templateUrl: './page-header.component.html',
})
export class PageHeader {
  title = input.required<string>();
  subtitle = input<string | null>(null);
  eyebrow = input<string | null>(null);
}
