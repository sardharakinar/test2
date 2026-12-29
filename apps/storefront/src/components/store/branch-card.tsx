import { telHref } from "@/lib/format";
import type { PublicBranch } from "@/lib/types";
import { IconClock, IconPhone, IconPin, IconWhatsApp } from "@/components/ui/icons";

function hoursSummary(b: PublicBranch) {
  if (!b.openingHours?.length) return null;
  const open = b.openingHours.filter((h) => !h.closed && h.open && h.close);
  const closed = b.openingHours.filter((h) => h.closed).map((h) => h.day);
  if (!open.length) return null;
  const same = open.every((h) => h.open === open[0]!.open && h.close === open[0]!.close);
  const range = same ? `${open[0]!.open}–${open[0]!.close}` : "Varies by day";
  return `${open.length === 7 ? "Daily" : `${open[0]!.day}–${open[open.length - 1]!.day}`} ${range}${closed.length ? ` · Closed ${closed.join(", ")}` : ""}`;
}

export function BranchCard({ branch, selected = false, compact = false, action }: { branch: PublicBranch; selected?: boolean; compact?: boolean; action?: React.ReactNode }) {
  const hours = hoursSummary(branch);
  return (
    <div className={`card flex flex-col p-6 ${selected ? "border-accent ring-1 ring-accent/40" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-normal">{branch.name}</h3>
          {branch.isPrimary && <p className="mt-0.5 text-[11px] uppercase tracking-widest text-accent">Main branch</p>}
        </div>
        {selected && <span className="rounded-pill bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent-strong">Selected</span>}
      </div>
      <ul className="mt-4 space-y-2.5 text-sm text-text-muted">
        {(branch.addressLine || branch.city) && (
          <li className="flex gap-2.5"><IconPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" /><span>{[branch.addressLine, branch.city, branch.state, branch.pincode].filter(Boolean).join(", ")}</span></li>
        )}
        {branch.phone && (
          <li className="flex gap-2.5"><IconPhone className="mt-0.5 h-4 w-4 shrink-0 text-accent" /><a className="hover:text-text" href={telHref(branch.phone)}>{branch.phone}</a></li>
        )}
        {!compact && hours && (
          <li className="flex gap-2.5"><IconClock className="mt-0.5 h-4 w-4 shrink-0 text-accent" /><span>{hours}</span></li>
        )}
      </ul>
      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        {branch.whatsappUrl && (
          <a href={branch.whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp px-4 py-2 text-sm">
            <IconWhatsApp className="h-4 w-4" /> WhatsApp
          </a>
        )}
        {branch.mapUrl && <a href={branch.mapUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline px-4 py-2 text-sm">Directions</a>}
        {action}
      </div>
    </div>
  );
}
