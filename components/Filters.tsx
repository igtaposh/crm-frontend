import { Search } from "lucide-react";
import { label, display, dateInput, type Row } from "@/constraints/records";
export function filterRows(rows: Row[], filters: Record<string, string>) {
  return rows.filter((row) =>
    Object.entries(filters).every(([key, value]) => {
      if (!value) return true;
      if (key === "search")
        return Object.values(row).some((v) =>
          display(v).toLowerCase().includes(value.toLowerCase()),
        );
      if (key === "from")
        return dateInput(row.date_from || row.created_at) >= value;
      if (key === "to")
        return dateInput(row.date_from || row.created_at) <= value;
      if (Array.isArray(row[key]))
        return row[key].some((item: Row) => item.title === value);
      return display(row[key]) === value;
    }),
  );
}
export default function Filters({
  rows,
  fields,
  filters,
  change,
}: {
  rows: Row[];
  fields: string[];
  filters: Record<string, string>;
  change: (filters: Record<string, string>) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative flex-1 min-w-44">
        <Search className="absolute top-3 left-3 text-muted" size={17} />
        <input
          className="min-w-0 max-w-full rounded-lg border border-line bg-panel pr-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60 w-full pl-10"
          placeholder="Search records…"
          value={filters.search || ""}
          onChange={(e) => change({ ...filters, search: e.target.value })}
        />
      </div>
      {fields.map((key) => {
        if (key === "from" || key === "to")
          return (
            <label
              key={key}
              className="min-w-0 text-[13px] font-medium gap-1.5 flex items-center"
            >
              {label(key)}
              <input
                className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                type="date"
                value={filters[key] || ""}
                onChange={(e) => change({ ...filters, [key]: e.target.value })}
              />
            </label>
          );
        const values = [
          ...new Set(
            rows.flatMap((row) =>
              Array.isArray(row[key])
                ? row[key].map((x: Row) => x.title)
                : [display(row[key])],
            ),
          ),
        ].filter((v) => v && v !== "—");
        return (
          <select
            className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
            key={key}
            aria-label={label(key)}
            value={filters[key] || ""}
            onChange={(e) => change({ ...filters, [key]: e.target.value })}
          >
            <option value="">{label(key)} · All</option>
            {values.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        );
      })}
      {Object.values(filters).some(Boolean) && (
        <button
          type="button"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 px-2 py-2.5 text-primary hover:bg-canvas"
          onClick={() => change({})}
        >
          Clear
        </button>
      )}
    </div>
  );
}
