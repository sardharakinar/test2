import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { ConfirmData, ConfirmDialog } from './confirm-dialog.component';

@Injectable({ providedIn: 'root' })
export class Confirm {
  private dialog = inject(MatDialog);
  ask(data: ConfirmData): Promise<boolean> {
    return firstValueFrom(
      this.dialog.open(ConfirmDialog, { data, width: '440px' }).afterClosed(),
    ).then((r) => !!r);
  }
  askNote(data: ConfirmData): Promise<{ note: string } | null> {
    return firstValueFrom(
      this.dialog.open(ConfirmDialog, { data, width: '460px' }).afterClosed(),
    ).then((r) => r ?? null);
  }
}
