import { Component, Injectable, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';

interface ConfirmData {
  title: string;
  message: string;
  confirmText?: string;
  danger?: boolean;
  prompt?: string;
}

@Component({
  selector: 'jh-confirm',
  imports: [MatDialogModule, MatButtonModule, FormsModule, MatFormFieldModule, MatInputModule],
  templateUrl: './dialogs.html',
})
export class ConfirmDialog {
  data = inject<ConfirmData>(MAT_DIALOG_DATA);
  ref = inject(MatDialogRef<ConfirmDialog>);
  note = '';
}

@Injectable({ providedIn: 'root' })
export class Confirm {
  private dialog = inject(MatDialog);
  ask(data: ConfirmData): Promise<boolean> {
    return firstValueFrom(this.dialog.open(ConfirmDialog, { data, width: '440px' }).afterClosed()).then((r) => !!r);
  }
  askNote(data: ConfirmData): Promise<{ note: string } | null> {
    return firstValueFrom(this.dialog.open(ConfirmDialog, { data, width: '460px' }).afterClosed()).then((r) => r ?? null);
  }
}
