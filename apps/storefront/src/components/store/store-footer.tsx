import Link from "next/link";
import { MARKETING_URL } from "@/lib/config";
import { telHref } from "@/lib/format";
import type { StoreInfo } from "@/lib/types";
import { IconPhone, IconWhatsApp } from "@/components/ui/icons";
import { BranchLink } from "./branch-link";

function FooterTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-4 text-[15px] font-medium uppercase tracking-[0.04em] text-text">{children}</h2>;
}

export function StoreFooter({ store }: { store: StoreInfo }) {
  const t = store.tenant;
  const top = store.categories.filter((c) => !c.parentId).slice(0, 6);
  const link = "tap text-sm text-text-muted hover:text-theme";
  const address = [t.addressLine, t.city, t.state].filter(Boolean).join(", ");
  return (
    <footer className="mt-24 bg-surface-alt">
      <div className="container-jh grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <p className="text-lg uppercase tracking-[0.18em] text-text">{t.name}</p>
          {t.tagline && <p className="mt-3 max-w-sm text-sm leading-relaxed text-text-muted">{t.tagline}</p>}
          {t.isDemo && <p className="mt-4 inline-block rounded-md bg-warning-soft px-3 py-1.5 text-xs text-warning">Demo business — products, prices, contacts and images are illustrative.</p>}
        </div>

        <nav aria-label="Shop">
          <FooterTitle>Shop</FooterTitle>
          <ul className="space-y-3">
            <li><BranchLink path="/products" className={link}>All jewellery</BranchLink></li>
            {top.map((c) => (
              <li key={c.id}><BranchLink path="/products" query={{ category: c.slug }} className={link}>{c.name}</BranchLink></li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Information">
          <FooterTitle>Information</FooterTitle>
          <ul className="space-y-3">
            {store.hasCatalogues && <li><BranchLink path="/catalogues" className={link}>Catalogues</BranchLink></li>}
            <li><BranchLink path="/branches" className={link}>Our branches ({store.branches.length})</BranchLink></li>
            <li><BranchLink path="/enquiry" className={link}>Enquiry list</BranchLink></li>
          </ul>
        </nav>

        <div>
          <FooterTitle>Contact us</FooterTitle>
          <ul className="space-y-3 text-sm text-text-muted">
            {address && <li>{address}</li>}
            {t.email && <li><a href={`mailto:${t.email}`} className={link}>{t.email}</a></li>}
            {t.phone && (
              <li>
                <a href={telHref(t.phone)} className={`${link} inline-flex items-center gap-2`}><IconPhone className="h-4 w-4" />{t.phone}</a>
              </li>
            )}
            {t.whatsapp && (
              <li>
                <a href={`https://wa.me/${t.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className={`${link} inline-flex items-center gap-2`}><IconWhatsApp className="h-4 w-4" />WhatsApp us</a>
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="container-jh flex flex-wrap items-center justify-between gap-3 py-5 text-[13px] text-text-muted">
          <span>© {new Date().getFullYear()} {t.name}. All rights reserved.</span>
          <span>Powered by <Link href={MARKETING_URL} className="tap hover:text-theme">JewelleryHub</Link></span>
        </div>
      </div>
    </footer>
  );
}
