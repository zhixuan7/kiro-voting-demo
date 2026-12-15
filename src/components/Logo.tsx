export function Logo({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 ${className ?? ''}`}>
      <svg width="32" height="32" viewBox="0 0 32 32" role="img" aria-label="BookSpace room icon">
        <rect x="2" y="2" width="28" height="28" rx="8" fill="#4f46e5" />
        <path d="M9 23V10.5L16 7l7 3.5V23" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
        <rect x="13" y="15" width="6" height="8" rx="1" fill="#fff" />
      </svg>
      <span className="text-xl font-bold tracking-tight text-ink">
        Book<span className="text-brand-600">Space</span>
      </span>
    </span>
  );
}
