import { mediaThumbUrl, mediaUrl } from '../integrations/storage';

export interface MediaRow {
  id: string;
  kind: string;
  purpose: string;
  status: string;
  storageDriver: string;
  fileKey: string;
  thumbKey: string | null;
  mimeType: string;
  sizeBytes: bigint;
  thumbSizeBytes?: bigint;
  width: number | null;
  height: number | null;
  altText: string | null;
  sortOrder: number;
  originalName: string | null;
  productId: string | null;
  createdAt: Date;
}

export function serializeMedia(m: MediaRow) {
  return {
    id: m.id,
    kind: m.kind,
    purpose: m.purpose,
    status: m.status,
    url: mediaUrl(m),
    thumbUrl: mediaThumbUrl(m),
    mimeType: m.mimeType,
    sizeBytes: Number(m.sizeBytes),
    width: m.width,
    height: m.height,
    altText: m.altText,
    sortOrder: m.sortOrder,
    originalName: m.originalName,
    productId: m.productId,
    createdAt: m.createdAt,
  };
}
