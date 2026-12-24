"use client";

import { useState } from "react";
import { PUBLIC_API_URL } from "@/lib/config";

export function LeadForm({ kind, defaultMessage = "" }: { kind: "DEMO" | "CONTACT"; defaultMessage?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body: Record<string, unknown> = {
      kind,
      name: String(fd.get("name") ?? ""),
      businessName: String(fd.get("businessName") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      email: String(fd.get("email") ?? "") || null,
      city: String(fd.get("city") ?? "") || null,
      message: String(fd.get("message") ?? "") || null,
      website: String(fd.get("website") ?? ""),
    };
    const bc = String(fd.get("branchCount") ?? "");
    if (bc) body.branchCount = Number(bc);
    setState("sending");
    setError(null);
    try {
      const res = await fetch(`${PUBLIC_API_URL}/api/public/demo-requests`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) {
        const j = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(j?.error?.message ?? "Could not send your request.");
      }
      setState("done");
    } catch (err) {
      setError((err as Error).message);
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <div className="card p-10 text-center" role="status">
        <p className="eyebrow">Thank you</p>
        <h3 className="mt-3 font-display text-3xl font-normal md:text-4xl">{kind === "DEMO" ? "Your demo request is in" : "Message received"}</h3>
        <p className="mt-3 text-sm text-text-muted">Our team will contact you on the phone number you shared, usually within one working day.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card grid gap-5 p-8 md:grid-cols-2" noValidate={false}>
      <div>
        <label className="label" htmlFor="name">Your name *</label>
        <input id="name" name="name" required minLength={2} className="input" autoComplete="name" />
      </div>
      <div>
        <label className="label" htmlFor="businessName">Business name *</label>
        <input id="businessName" name="businessName" required minLength={2} className="input" autoComplete="organization" />
      </div>
      <div>
        <label className="label" htmlFor="phone">Phone / WhatsApp *</label>
        <input id="phone" name="phone" required type="tel" pattern="\+?[0-9 ()\-]{7,20}" placeholder="+91 98250 12345" className="input" autoComplete="tel" />
      </div>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" className="input" autoComplete="email" />
      </div>
      <div>
        <label className="label" htmlFor="city">City</label>
        <input id="city" name="city" className="input" autoComplete="address-level2" />
      </div>
      {kind === "DEMO" ? (
        <div>
          <label className="label" htmlFor="branchCount">Number of branches</label>
          <input id="branchCount" name="branchCount" type="number" min={1} max={1000} className="input" />
        </div>
      ) : (
        <div />
      )}
      <div className="md:col-span-2">
        <label className="label" htmlFor="message">{kind === "DEMO" ? "Anything we should know?" : "Message"}</label>
        <textarea id="message" name="message" rows={4} defaultValue={defaultMessage} required={kind === "CONTACT"} className="input" />
      </div>
      <div className="hidden" aria-hidden>
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {error && <p className="md:col-span-2 rounded-md bg-error-soft px-4 py-3 text-sm text-error" role="alert">{error}</p>}
      <div className="md:col-span-2">
        <button type="submit" className="btn btn-primary w-full md:w-auto" disabled={state === "sending"}>
          {state === "sending" ? "Sending…" : kind === "DEMO" ? "Request my demo" : "Send message"}
        </button>
      </div>
    </form>
  );
}
