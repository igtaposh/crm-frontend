import RecordValue from "./RecordValue";
import { label, type Row } from "@/constraints/records";
import StatusBadge from "./StatusBadge";
export default function Details({ row }: { row: Row }) {
  const images = Array.from(
    new Set(
      [
        row.cover_image_link,
        ...(Array.isArray(row.images_link) ? row.images_link : []),
      ].filter(
        (url): url is string =>
          typeof url === "string" && /^https?:\/\//i.test(url),
      ),
    ),
  );
  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      {images.length > 0 && (
        <div className="flex gap-2 overflow-auto">
          {images.map((url) => (
            <a
              key={url}
              className="transition-colors duration-200 shrink-0"
              href={url}
              target="_blank"
              rel="noreferrer"
            >
              <img
                className="h-48 rounded-xl"
                src={url}
                alt="Gallery"
                referrerPolicy="no-referrer"
              />
            </a>
          ))}
        </div>
      )}
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {Object.entries(row)
          .filter(
            ([key, v]) =>
              v != null &&
              !key.endsWith("_deleted_at") &&
              key !== "creator_id" &&
              !(key === "destination_ids" && row.vehicle_name) &&
              v !== "" &&
              !(key === "branch_id" && row.branch_name) &&
              !(key === "client" && row.client_name) &&
              !(
                key === "deleted_user_name" &&
                (row.user_name ||
                  row.fulfield_by_name ||
                  row.assigned_user_name)
              ) &&
              !(key === "user_id" && row.user_name) &&
              !(key === "assigned_to" && row.assigned_user_name) &&
              !(key === "quary_id" && row.quary_no) &&
              !(key === "itinerary_id" && row.itinerary_name) &&
              !(key === "vendor" && row.vendor_name) &&
              !(key === "operator" && row.operator_name) &&
              !(key === "destinations" && row.destination_name) &&
              !(key === "fulfield_by" && row.fulfield_by_name) &&
              ![
                "id",
                "slug",
                "organization_id",
                "role_id",
                "password_hash",
                "idempotency_key",
                "images_link",
                "cover_image_link",
                "permissions",
                "session_version",
              ].includes(key),
          )
          .map(([key, v]) => (
            <div
              key={key}
              className={`min-w-0 ${Array.isArray(v) || String(v).length > 60 ? "col-span-full" : ""}`}
            >
              <dt className="text-xs text-muted mb-1">{label(key)}</dt>
              <dd className="break-words whitespace-pre-line font-medium">
                {key.endsWith("status") ? (
                  <StatusBadge status={v} />
                ) : (
                  <RecordValue row={row} field={key} />
                )}
              </dd>
            </div>
          ))}
      </dl>
    </div>
  );
}
