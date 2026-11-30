/** The Weftly mark: three leaning bars on a dark tile. */
export function Mark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" role="img" aria-label="Weftly">
      <rect width="24" height="24" rx="5.5" fill="#1C1C1E" />
      <path d="M6.17 5.88L21.32 5.88L19.57 9.38L4.43 9.38Z" fill="#F4F4F5" />
      <path d="M5.3 10.25L15.79 10.25L14.04 13.75L3.55 13.75Z" fill="#5AA9FF" />
      <path d="M4.43 14.62L10.25 14.62L8.5 18.12L2.68 18.12Z" fill="#007AFF" />
    </svg>
  );
}
