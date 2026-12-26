export default function ProgressBar({ label }: { label: string }) {
  return (
    <div
      className="h-1 overflow-hidden bg-soft"
      role="progressbar"
      aria-label={label}
    >
      <div className="h-full w-1/3 bg-primary animate-query-progress" />
    </div>
  );
}
