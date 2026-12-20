import { ChevronRight } from "lucide-react";
import RecordValue from "./RecordValue";
import { label, money, type Row } from "@/constraints/records";
import StatusBadge from "./StatusBadge";
export default function Table({
  rows,
  columns,
  open,
}: {
  rows: Row[];
  columns: string[];
  open?: (row: Row) => void;
}) {
  return (
    <div className="border-line overflow-x-auto rounded-xl bg-panel border">
      <table className="w-full">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                className="whitespace-nowrap border-b border-line bg-soft px-4 py-3.5 text-left text-xs font-semibold text-muted"
                key={c}
              >
                {label(c)}
              </th>
            ))}
            {open && (
              <th className="whitespace-nowrap border-b border-line bg-soft px-4 py-3.5 text-left text-xs font-semibold text-muted">
                Details
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className={
                open
                  ? "cursor-pointer transition-colors hover:bg-soft"
                  : "hover:bg-soft"
              }
              onClick={() => open?.(row)}
            >
              {columns.map((c) => (
                <td
                  key={c}
                  className="whitespace-nowrap border-b border-line px-4 py-3.5 text-left text-[13px] first:font-semibold max-w-64 truncate"
                >
                  {c.endsWith("status") ? (
                    <StatusBadge status={row[c]} />
                  ) : [
                      "amount",
                      "due_amount",
                      "base_price",
                      "final_amount",
                    ].includes(c) ? (
                    money(row[c], row.currency)
                  ) : (
                    <RecordValue row={row} field={c} />
                  )}
                </td>
              ))}
              {open && (
                <td className="whitespace-nowrap border-b border-line px-4 py-3.5 text-left text-[13px]">
                  <button
                    type="button"
                    aria-label="View details"
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 p-2 text-muted hover:bg-canvas hover:text-primary"
                  >
                    <ChevronRight size={16} />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
