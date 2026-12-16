export default function Skeleton() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs grid gap-5 animate-pulse"
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="h-8 bg-canvas rounded-lg" />
      ))}
    </div>
  );
}
