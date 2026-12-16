import type { TooltipContentProps } from "recharts";

export default function ChartTooltip({
  active,
  label,
  payload,
}: Pick<TooltipContentProps<number, string>, "active" | "label" | "payload">) {
  if (!active || !payload.length) return null;
  return (
    <div className="grid gap-1 rounded-xl border border-line bg-panel px-4 py-3 text-sm text-ink shadow-lg">
      {label != null && <strong className="font-semibold">{label}</strong>}
      {payload.map((item) => (
        <div
          key={String(item.name)}
          className="flex items-center justify-between gap-5"
        >
          <span className="capitalize text-muted">{item.name}</span>
          <span className="font-medium tabular-nums">{String(item.value)}</span>
        </div>
      ))}
    </div>
  );
}
