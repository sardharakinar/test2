import type { Metadata } from "next";
import { EnquiryCart } from "@/components/store/enquiry-cart";

export const metadata: Metadata = { title: "Enquiry list", robots: { index: false, follow: false } };

export default function EnquiryPage() {
  return (
    <div className="container-jh py-10">
      <h1 className="text-3xl font-normal uppercase tracking-[0.04em]">Enquiry list</h1>
      <p className="mt-2 text-sm text-text-muted">Review your selection and send it to a branch on WhatsApp.</p>
      <div className="mt-8">
        <EnquiryCart />
      </div>
    </div>
  );
}
