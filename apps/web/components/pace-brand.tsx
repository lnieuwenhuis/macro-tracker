type BrandProps = { className?: string };

export function PaceMark({ className }: BrandProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 35 28" className={className} width="35" height="28">
      <path fill="currentColor" d="M0 25 10 3h7L7 25zm10 0L20 3h7L17 25zm10 0 9-20 6 20z" />
    </svg>
  );
}

export function PaceBrand({ className = "" }: BrandProps) {
  return (
    <span className={`pace-brand ${className}`}>
      <PaceMark />
      Macro Tracker
    </span>
  );
}
