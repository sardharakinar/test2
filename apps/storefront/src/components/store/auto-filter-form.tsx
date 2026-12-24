"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";

const DEBOUNCE_MS = 500;

export function AutoFilterForm({ action, className, children }: { action: string; className?: string; children: React.ReactNode }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const search = useSearchParams().toString();
  const lastQuery = useRef<string>(search);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    formRef.current?.setAttribute("data-enhanced", "");
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    if (search !== lastQuery.current) formRef.current?.reset();
    lastQuery.current = search;
  }, [search]);

  function buildQuery() {
    const form = formRef.current;
    if (!form) return null;
    const params = new URLSearchParams();
    new FormData(form).forEach((value, key) => {
      const v = String(value).trim();
      if (v !== "") params.set(key, v);
    });
    return params.toString();
  }

  function navigate() {
    if (timer.current) clearTimeout(timer.current);
    const query = buildQuery();
    if (query === null) return;
    if (query === lastQuery.current) return;
    lastQuery.current = query;
    const url = new URL(action, window.location.href);
    url.search = query;
    startTransition(() => {
      router.replace(`${url.pathname}${url.search}`, { scroll: false });
    });
  }

  function schedule() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(navigate, DEBOUNCE_MS);
  }

  function onInput(e: React.FormEvent<HTMLFormElement>) {
    const t = e.target as HTMLInputElement;
    if (t.tagName === "INPUT" && (t.type === "text" || t.type === "search" || t.type === "number")) schedule();
  }

  function onChange(e: React.ChangeEvent<HTMLFormElement>) {
    const t = e.target as unknown as HTMLInputElement;
    if (t.tagName === "SELECT" || t.type === "checkbox" || t.type === "radio") navigate();
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    navigate();
  }

  return (
    <form
      ref={formRef}
      method="get"
      action={action}
      onInput={onInput}
      onChange={onChange}
      onSubmit={onSubmit}
      aria-busy={pending}
      className={`group/filters ${className ?? ""}`}
    >
      {children}
      {pending && <p className="text-xs text-text-muted" role="status">Updating results…</p>}
    </form>
  );
}
