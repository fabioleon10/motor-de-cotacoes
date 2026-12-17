export function LogoMarca({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="14" fill="#0f5047" />
      <path
        d="M32 10 L50 18 V31 C50 43 42 51 32 55 C22 51 14 43 14 31 V18 Z"
        fill="none"
        stroke="#f2b04a"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <path
        d="M24 34 L24 28 L32 22 L40 28 L40 34"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <rect x="29" y="33" width="6" height="8" rx="1.5" fill="#fff" />
    </svg>
  );
}

export function Logo({ claro = false, sub = true }: { claro?: boolean; sub?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMarca />
      <span className="leading-tight">
        <span className={`block text-lg font-extrabold tracking-tight ${claro ? "text-white" : "text-marca-800"}`}>
          guarita
        </span>
        {sub && (
          <span className={`block text-[10px] font-semibold uppercase tracking-[0.14em] ${claro ? "text-marca-200" : "text-marca-500"}`}>
            Proteção Veicular
          </span>
        )}
      </span>
    </span>
  );
}
