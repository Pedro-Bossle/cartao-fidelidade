import type { StampIcon } from "@/lib/db/types";

/** Desenhos dos carimbos, em 24×24, usando a cor do texto. */
export function StampGlyph({ icon, className }: { icon: StampIcon; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      {icon === "coffee" && (
        <>
          <path d="M4 9h13v5.5A5.5 5.5 0 0 1 11.5 20h-2A5.5 5.5 0 0 1 4 14.5V9Z" />
          <path d="M16.5 10.5h1.25a2.75 2.75 0 0 1 0 5.5H16" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M8 6.5c-1-1.2 1-2 0-3.5M12.5 6.5c-1-1.2 1-2 0-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {icon === "scissors" && (
        <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="6.5" cy="6.5" r="2.8" />
          <circle cx="6.5" cy="17.5" r="2.8" />
          <path d="M8.9 8.1 20 17M8.9 15.9 20 7" />
        </g>
      )}
      {icon === "paw" && (
        <>
          <ellipse cx="5.2" cy="11" rx="2" ry="2.6" transform="rotate(-20 5.2 11)" />
          <ellipse cx="9.3" cy="6.4" rx="2" ry="2.8" />
          <ellipse cx="14.7" cy="6.4" rx="2" ry="2.8" />
          <ellipse cx="18.8" cy="11" rx="2" ry="2.6" transform="rotate(20 18.8 11)" />
          <path d="M12 11.2c2.8 0 5.6 3.2 5.6 5.9 0 1.8-1.3 2.7-2.8 2.7-1.100 0-1.800-.6-2.800-.6s-1.700.6-2.800.6c-1.500 0-2.800-.9-2.800-2.700 0-2.700 2.800-5.900 5.600-5.900Z" />
        </>
      )}
      {icon === "star" && (
        <path d="m12 2.800 2.800 5.900 6.400.8-4.700 4.400 1.200 6.400L12 17.200l-5.700 3.100 1.200-6.400L2.800 9.500l6.400-.8L12 2.800Z" />
      )}
    </svg>
  );
}

export function GiftGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12v8h14v-8M3.500 8h17v4h-17zM12 8v12" />
      <path d="M12 8C9 8 7.200 6.800 7.200 5.300S9 3 10 4s2 4 2 4 1-3 2-4 2.800-.2 2.800 1.300S15 8 12 8Z" />
    </svg>
  );
}
