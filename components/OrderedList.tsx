import { ArrowUp, ArrowDown, Trash2 } from "lucide-react";
import type { Row } from "@/constraints/records";
import { useState } from "react";
import RecordSelect, {
  RecordOptionSummary,
  type RecordOptionKind,
} from "./RecordSelect";
export default function OrderedList({
  name,
  options,
  ids,
  change,
  kind,
}: {
  name: string;
  options?: Row[];
  ids: string[];
  change: (ids: string[]) => void;
  kind?: RecordOptionKind;
}) {
  const [id, setId] = useState("");
  function move(i: number, offset: number) {
    const next = [...ids];
    next.splice(i, 1);
    next.splice(i + offset, 0, ids[i]);
    change(next);
  }
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2">
      <div className="flex gap-2">
        {options ? (
          <div className="min-w-0 flex-1">
            <RecordSelect
              label={name}
              value={id}
              options={options.filter((o) => !ids.includes(String(o.id)))}
              kind={kind || "name"}
              onChange={setId}
            />
          </div>
        ) : (
          <input
            className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60 flex-1"
            placeholder={`${name} UUID`}
            value={id}
            onChange={(e) => setId(e.target.value.trim())}
          />
        )}
        <button
          type="button"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
          disabled={
            !id ||
            ids.includes(id) ||
            (!!options && !options.some((o) => String(o.id) === id))
          }
          onClick={() => {
            change([...ids, id]);
            setId("");
          }}
        >
          Add
        </button>
      </div>
      {ids.map((value, i) => {
        const record = options?.find((o) => String(o.id) === value);
        return (
          <div
            key={value}
            className="flex min-w-0 items-center gap-2 rounded-xl border border-line bg-panel p-2.5"
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-soft text-xs font-semibold text-muted">
              {i + 1}
            </span>
            <span className="mr-auto min-w-0 flex-1 truncate">
              {record ? (
                <RecordOptionSummary record={record} kind={kind || "name"} />
              ) : (
                <span className="truncate">{value}</span>
              )}
            </span>
            <button
              type="button"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 p-2 text-muted hover:bg-canvas hover:text-primary"
              aria-label="Move up"
              disabled={!i}
              onClick={() => move(i, -1)}
            >
              <ArrowUp size={16} />
            </button>
            <button
              type="button"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 p-2 text-muted hover:bg-canvas hover:text-primary"
              aria-label="Move down"
              disabled={i === ids.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown size={16} />
            </button>
            <button
              type="button"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 p-2 text-muted hover:bg-canvas hover:text-primary"
              aria-label="Remove"
              onClick={() => change(ids.filter((x) => x !== value))}
            >
              <Trash2 size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
