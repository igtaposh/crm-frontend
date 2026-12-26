import { Star } from "lucide-react";
import { label, money, type Row } from "@/constraints/records";
import RecordValue from "./RecordValue";
import StatusBadge from "./StatusBadge";

// Helper to show how many days are left until a rate expires.
function getExpiryLabel(validTo?: string) {
  if (!validTo) return "";
  const datePart = String(validTo).slice(0, 10);
  const end = new Date(`${datePart}T12:00:00`);
  if (Number.isNaN(end.getTime())) return "";

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const daysLeft = Math.round((end.getTime() - today.getTime()) / 86400000);

  if (daysLeft < 0) {
    const daysAgo = Math.abs(daysLeft);
    return `(expired ${daysAgo} ${daysAgo === 1 ? "day" : "days"} ago)`;
  }
  if (daysLeft === 0) return "(expiring today)";
  return `(expiring in ${daysLeft} ${daysLeft === 1 ? "day" : "days"})`;
}

// Displays a cover image and small gallery thumbnails underneath.
export function PreviewImages({
  row,
  showGallery = true,
}: {
  row: Row;
  showGallery?: boolean;
}) {
  const cover =
    typeof row.cover_image_link === "string" &&
    /^https?:\/\//i.test(row.cover_image_link)
      ? row.cover_image_link
      : "";

  const gallery = showGallery
    ? Array.from(
        new Set(
          (Array.isArray(row.images_link) ? row.images_link : []).filter(
            (url): url is string =>
              typeof url === "string" &&
              /^https?:\/\//i.test(url) &&
              url !== cover,
          ),
        ),
      )
    : [];

  if (!cover && gallery.length === 0) return null;

  return (
    <div className="grid gap-2">
      {cover && (
        <a href={cover} target="_blank" rel="noreferrer" className="block">
          <img
            src={cover}
            alt="Cover"
            referrerPolicy="no-referrer"
            onError={(e) => {
              if (!e.currentTarget.src.endsWith("/summit.jpg"))
                e.currentTarget.src = "/summit.jpg";
            }}
            className="h-48 w-full border-2 border-strong bg-soft object-cover"
          />
        </a>
      )}
      {gallery.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {gallery.map((url) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noreferrer"
              className="block shrink-0"
            >
              <img
                src={url}
                alt="Gallery"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (!e.currentTarget.src.endsWith("/summit.jpg"))
                    e.currentTarget.src = "/summit.jpg";
                }}
                className="size-16 border-2 border-strong bg-soft object-cover"
              />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// Displays a 5-star hotel rating matching HotelStars.tsx.
export function StarRating({ value }: { value: unknown }) {
  const stars = Number(value || 0);
  if (!stars) return <span>—</span>;

  return (
    <span
      role="img"
      className="inline-flex items-center gap-1"
      aria-label={`${stars} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={17}
          strokeWidth={1.5}
          aria-hidden="true"
          className={
            n <= stars ? "fill-amber-400 text-amber-500" : "text-muted"
          }
        />
      ))}
      <span className="ml-1 text-xs text-muted">{stars} / 5</span>
    </span>
  );
}

// Displays a base price alongside red rate-expiry text.
export function PriceWithExpiry({ row }: { row: Row }) {
  const expiry = getExpiryLabel(row.price_valid_to);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span>{money(row.base_price, row.currency)}</span>
      {expiry && (
        <span className="text-xs font-semibold text-danger">{expiry}</span>
      )}
    </span>
  );
}

// Shared preview field list that keeps every drawer consistent and beginner-friendly.
export function PreviewFields({
  row,
  fields,
  labels = {},
  wideFields = ["address", "description", "notes", "permissions"],
  renderValue,
}: {
  row: Row;
  fields: string[];
  labels?: Record<string, string>;
  wideFields?: string[];
  renderValue?: (key: string, value: unknown) => React.ReactNode;
}) {
  return (
    <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {fields.map((key) => {
        const value = row[key];
        const isWide =
          wideFields.includes(key) || String(value || "").length > 60;
        const fieldLabel = labels[key] || (key === "gstin" ? "GSTIN" : label(key));

        return (
          <div key={key} className={`min-w-0 ${isWide ? "col-span-full" : ""}`}>
            <dt className="mb-1 text-xs text-muted">{fieldLabel}</dt>
            <dd className="break-words whitespace-pre-line font-medium">
              {renderValue?.(key, value) ??
                (key === "status" ? (
                  <StatusBadge status={value} />
                ) : (
                  <RecordValue row={row} field={key} />
                ))}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

// Standard footer row for drawer action buttons (Edit, Status, Price, Delete, etc.).
export function PreviewActions({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
      {children}
    </div>
  );
}
