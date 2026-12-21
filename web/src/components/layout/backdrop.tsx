/**
 * Decorative page background: a soft dot grid plus a few large flat shapes in
 * the accent colours. Purely visual (aria-hidden, no pointer events); the shapes
 * drift slowly and stand still under prefers-reduced-motion.
 */
export function Backdrop() {
  return (
    <div aria-hidden className="backdrop-layer pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="backdrop-dots absolute inset-0" />
      {/* top left: big sun circle with a ring */}
      <svg className="backdrop-shape backdrop-drift-a absolute -left-24 top-24 w-[22rem] max-md:w-56" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="80" fill="var(--color-sun-soft)" />
        <circle cx="100" cy="100" r="96" fill="none" stroke="var(--color-sun)" strokeOpacity="0.35" strokeWidth="3" strokeDasharray="2 12" strokeLinecap="round" />
      </svg>
      {/* right: grape blob */}
      <svg className="backdrop-shape backdrop-drift-b absolute -right-28 top-[38%] w-[26rem] max-md:w-64" viewBox="0 0 200 200">
        <path
          fill="var(--color-grape-soft)"
          d="M156 46c22 22 30 58 16 86s-50 50-86 48-62-26-70-58 8-66 34-82 84-16 106 6Z"
        />
      </svg>
      {/* bottom left: hint-coloured squiggle */}
      <svg className="backdrop-shape backdrop-drift-c absolute bottom-16 left-[6%] w-56 max-md:w-36" viewBox="0 0 220 60">
        <path
          d="M6 30c18-24 36-24 54 0s36 24 54 0 36-24 54 0 30 20 46 6"
          fill="none"
          stroke="var(--color-hint)"
          strokeOpacity="0.22"
          strokeWidth="10"
          strokeLinecap="round"
        />
      </svg>
      {/* scattered small shapes */}
      <svg className="backdrop-shape backdrop-drift-b absolute left-[3%] top-[58%] w-10 max-md:hidden" viewBox="0 0 40 40">
        <path d="M20 4v32M4 20h32" stroke="var(--color-coral)" strokeOpacity="0.45" strokeWidth="7" strokeLinecap="round" />
      </svg>
      <svg className="backdrop-shape backdrop-drift-a absolute right-[12%] top-[12%] w-14 max-md:w-9" viewBox="0 0 40 40">
        <path d="M20 5 36 33H4Z" fill="var(--color-coral-soft)" stroke="var(--color-coral)" strokeOpacity="0.35" strokeWidth="3" strokeLinejoin="round" />
      </svg>
      <svg className="backdrop-shape backdrop-drift-c absolute bottom-[18%] right-[30%] w-12 max-md:hidden" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="14" fill="none" stroke="var(--color-brand)" strokeOpacity="0.25" strokeWidth="6" />
      </svg>
      <svg className="backdrop-shape backdrop-drift-a absolute bottom-[8%] right-[6%] w-44 max-md:w-28" viewBox="0 0 200 200">
        <rect x="30" y="30" width="140" height="140" rx="36" fill="var(--color-hint-soft)" transform="rotate(14 100 100)" />
      </svg>
    </div>
  );
}

/** Flat wave that hangs below the dark header bar. */
export function HeaderWave() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-x-0 top-full h-3 w-full text-ink" viewBox="0 0 1200 12" preserveAspectRatio="none">
      <path fill="currentColor" d="M0 0h1200v4c-50 0-50 8-100 8S1050 4 1000 4s-50 8-100 8S850 4 800 4s-50 8-100 8S650 4 600 4s-50 8-100 8S450 4 400 4s-50 8-100 8S250 4 200 4s-50 8-100 8S50 4 0 4Z" />
    </svg>
  );
}
