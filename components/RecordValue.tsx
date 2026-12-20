import { display, type Row } from "@/constraints/records";

export default function RecordValue({
  row,
  field,
}: {
  row: Row;
  field: string;
}) {
  const value = row[field];
  if (Array.isArray(value))
    return (
      <>
        {value.map((item, index) => (
          <span key={item?.id || item?.destination_id || index}>
            {index > 0 && " · "}
            {display(item)}
            {item?.deleted_at && (
              <small className="ml-1 text-xs text-danger">
                No longer available
              </small>
            )}
          </span>
        ))}
      </>
    );
  const text = display(value);
  const deletedUser =
    text.endsWith(" (No longer available)") && field.endsWith("_name");
  const deleted =
    deletedUser ||
    field === "deleted_user_name" ||
    row[`${field}_deleted_at`] ||
    (field === "creator_name" && !row.creator_id && value) ||
    (row.deleted_at &&
      ["title", "name", "vehicle_name", "quary_no"].includes(field));
  return (
    <>
      {deletedUser ? text.slice(0, -" (No longer available)".length) : text}
      {deleted && (
        <small className="block text-xs font-medium text-danger">
          No longer available
        </small>
      )}
    </>
  );
}
