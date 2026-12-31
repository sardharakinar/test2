import { Injectable } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';

@Injectable()
export class JhPaginatorIntl extends MatPaginatorIntl {
  override itemsPerPageLabel = 'Records per page';
  override nextPageLabel = 'Next page';
  override previousPageLabel = 'Previous page';
  override firstPageLabel = 'First page';
  override lastPageLabel = 'Last page';

  override getRangeLabel = (page: number, pageSize: number, length: number): string => {
    if (length === 0 || pageSize === 0) return '0 records';
    const start = page * pageSize + 1;
    const end = Math.min(length, start + pageSize - 1);
    return `${start} - ${end} of ${length}`;
  };
}
