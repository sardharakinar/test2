import { formatInr } from '../../lib/money';

export function whatsappDigits(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) d = '91' + d;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

export function whatsappUrl(phone: string | null | undefined, text: string): string | null {
  const digits = whatsappDigits(phone);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export interface EnquiryLine {
  productName: string;
  productCode: string;
  variantLabel?: string | null;
  quantity: number;
  unitPrice?: number | null;
  showPrice: boolean;
}

export function buildEnquiryMessage(args: {
  businessName: string;
  branchName: string;
  lines: EnquiryLine[];
  customerName?: string | null;
  customerPhone?: string | null;
  customerCity?: string | null;
  businessNameOfCustomer?: string | null;
  message?: string | null;
  reference: string;
  catalogueTitle?: string | null;
}) {
  const out: string[] = [];
  out.push(`Hello ${args.businessName},`, '');
  out.push(args.catalogueTitle ? `I am interested in the following products from your "${args.catalogueTitle}" catalogue.` : 'I am interested in the following products.', '');
  out.push(`Branch: ${args.branchName}`, '');
  args.lines.forEach((l, i) => {
    const prefix = args.lines.length > 1 ? `${i + 1}. ` : '';
    const pad = args.lines.length > 1 ? '   ' : '';
    out.push(`${prefix}Product: ${l.productName}`);
    out.push(`${pad}Code: ${l.productCode}`);
    if (l.variantLabel && l.variantLabel !== 'Standard') out.push(`${pad}Variant: ${l.variantLabel}`);
    out.push(`${pad}Quantity: ${l.quantity}`);
    if (l.showPrice && l.unitPrice !== null && l.unitPrice !== undefined) out.push(`${pad}Price: ${formatInr(l.unitPrice)} each`);
    out.push('');
  });
  const who = [
    args.customerName ? `Name: ${args.customerName}` : null,
    args.businessNameOfCustomer ? `Business: ${args.businessNameOfCustomer}` : null,
    args.customerCity ? `City: ${args.customerCity}` : null,
    args.customerPhone ? `Phone: ${args.customerPhone}` : null,
  ].filter(Boolean) as string[];
  if (who.length) out.push(...who, '');
  if (args.message) out.push(args.message, '');
  out.push('Please share availability and further details.');
  out.push(`Ref: ${args.reference}`);
  return out.join('\n');
}
