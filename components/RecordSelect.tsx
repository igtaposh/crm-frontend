"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Building2, ChevronDown, Hotel, MapPin, Star } from "lucide-react";
import { title, type Row } from "@/constraints/records";

export type RecordOptionKind = "branch" | "destination" | "hotel" | "name";

function text(value: unknown) {
  return typeof value === "string" || typeof value === "number"
    ? String(value).trim()
    : "";
}

function optionDetails(record: Row, kind: RecordOptionKind) {
  if (kind === "branch")
    return {
      location: [text(record.city), text(record.state)]
        .filter(Boolean)
        .join(" · "),
      stars: "",
    };
  if (kind === "destination")
    return {
      location: [text(record.state), text(record.country)]
        .filter(Boolean)
        .join(" · "),
      stars: "",
    };
  if (kind === "hotel") {
    const destination =
      text(record.destination_name) ||
      text(record.destination_title) ||
      (record.destinations && typeof record.destinations === "object"
        ? title(record.destinations)
        : "");
    const stars = text(record.stars);
    return {
      location: destination,
      stars: stars ? `${stars} ${stars === "1" ? "star" : "stars"}` : "",
    };
  }
  return { location: "", stars: "" };
}

function OptionIcon({ kind }: { kind: RecordOptionKind }) {
  const Icon =
    kind === "branch"
      ? Building2
      : kind === "destination"
        ? MapPin
        : kind === "hotel"
          ? Hotel
          : Building2;
  return <Icon size={19} aria-hidden="true" />;
}

export function RecordOptionSummary({
  record,
  kind,
  compact = false,
}: {
  record: Row;
  kind: RecordOptionKind;
  compact?: boolean;
}) {
  const details = optionDetails(record, kind);
  const image = text(record.cover_image_link);
  const heading = title(record);
  return (
    <span className="flex min-w-0 items-center gap-3 text-left">
      {image ? (
        <img
          className={`${compact ? "size-10" : "size-12"} shrink-0 rounded-lg object-cover`}
          src={image}
          alt=""
          loading="lazy"
        />
      ) : (
        <span
          className={`${compact ? "size-10" : "size-12"} flex shrink-0 items-center justify-center rounded-lg bg-soft text-muted`}
          aria-hidden="true"
        >
          <OptionIcon kind={kind} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink">
          {heading}
        </span>
        {(details.location || details.stars) && (
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-normal text-muted">
            {details.location && (
              <span className="truncate">{details.location}</span>
            )}
            {details.stars && (
              <span className="inline-flex items-center gap-1">
                <Star
                  size={12}
                  className="fill-amber-400 text-amber-500"
                  aria-hidden="true"
                />
                {details.stars}
              </span>
            )}
          </span>
        )}
      </span>
    </span>
  );
}

export default function RecordSelect({
  name,
  label,
  value,
  options,
  kind,
  required = false,
  onChange,
}: {
  name?: string;
  label: string;
  value: string;
  options: Row[];
  kind: RecordOptionKind;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const selected = options.find((option) => String(option.id) === value);
  function closeOnEscape(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      setOpen(false);
      trigger.current?.focus();
    }
  }

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  return (
    <div className="relative min-w-0" ref={root}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        ref={trigger}
        type="button"
        className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-line bg-panel p-2.5 text-left transition-colors hover:border-primary/50 focus:outline-2 focus:outline-offset-1 focus:outline-primary"
        aria-label={`${label}${required ? " (required)" : ""}: ${selected ? title(selected) : value || `Select ${label.toLowerCase()}`}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onKeyDown={closeOnEscape}
        onClick={() => setOpen((current) => !current)}
      >
        {selected ? (
          <RecordOptionSummary record={selected} kind={kind} compact />
        ) : (
          <span className="min-w-0 flex-1 truncate px-1 text-sm font-normal text-muted">
            {value || `Select ${label.toLowerCase()}…`}
          </span>
        )}
        <ChevronDown
          className={`ml-auto size-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          id={id}
          className="absolute left-0 right-0 z-30 mt-2 max-h-72 overflow-y-auto rounded-xl border border-line bg-panel p-1.5 shadow-xl"
          role="listbox"
          aria-label={label}
          onKeyDown={closeOnEscape}
        >
          {options.length ? (
            options.map((option) => {
              const optionValue = String(option.id);
              const isSelected = optionValue === value;
              return (
                <button
                  type="button"
                  key={optionValue}
                  role="option"
                  aria-selected={isSelected}
                  className={`w-full rounded-lg p-2 text-left transition-colors hover:bg-canvas focus:outline-2 focus:outline-inset focus:outline-primary ${isSelected ? "bg-soft" : ""}`}
                  onClick={() => {
                    onChange(optionValue);
                    setOpen(false);
                    trigger.current?.focus();
                  }}
                >
                  <RecordOptionSummary record={option} kind={kind} />
                </button>
              );
            })
          ) : (
            <p className="px-3 py-4 text-center text-sm text-muted">
              No {label.toLowerCase()} available.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
