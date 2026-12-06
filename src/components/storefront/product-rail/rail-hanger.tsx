/** Decorative hanger hook aligned to the rail line (no parallax / tilt). */
export function RailHanger({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 28"
      aria-hidden
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M32 2.5c-2.4 0-4.2 1.7-4.2 4.1 0 1.6.8 2.9 2.1 3.6L18 18.5h28L34.1 10.2c1.3-.7 2.1-2 2.1-3.6 0-2.4-1.8-4.1-4.2-4.1Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10 20.5h44"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M14 20.5c2.2 3.2 6.8 5.2 18 5.2s15.8-2 18-5.2"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}
