export function NoPhoto({ large = false }: { large?: boolean }) {
  return (
    <span className="flex h-full flex-col items-center justify-center gap-2 text-text-muted">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true" className={large ? "h-14 w-14 text-accent" : "h-9 w-9 text-accent"}>
        <path d="M6 3h12l4 6-10 12L2 9l4-6Z" />
        <path d="M2 9h20M12 21 8 9l4-6 4 6-4 12" />
      </svg>
      <span className={large ? "text-sm" : "text-xs"}>Photo coming soon</span>
    </span>
  );
}
