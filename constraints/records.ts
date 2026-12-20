// Values vary across the API's flat list rows and nested relationship records.
export type Row = Record<string, any>;
export function label(key: string) {
  const names: Record<string, string> = {
    creator_name: "Created by",
    user_name: "Created by",
    deleted_user_name: "Former user",
    childs: "Children",
    quary_no: "Query reference",
    quary_id: "Query",
    payment_no: "Payment reference",
    fulfield_by_name: "Recorded by",
    password_hash: "Password",
    destination_ids: "Destinations",
    destination_names: "Destinations",
    hotel_ids: "Hotels",
    images_link: "Gallery images",
    cover_image_link: "Cover image",
    role_id: "Role",
    quaries: "Queries",
    roles: "User roles",
    vendors: "Hotel vendors",
    operators: "Transport operators",
    bookings: "Hotel and transport bookings",
    branch_id: "Branch",
    itinerary_id: "Itinerary",
    assigned_to: "Representative",
    destinations: "Destinations",
    base_price: "Base price",
    date_from: "Departure",
    date_to: "Return",
    due_amount: "Outstanding",
    final_amount: "Package amount",
  };
  return (
    names[key] || key.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase())
  );
}
export function title(row: Row): string {
  return (
    row.payment_no ||
    row.quary_no ||
    row.title ||
    row.vehicle_name ||
    row.name ||
    row.branch_name ||
    row.email ||
    row.id
  );
}
export function display(value: unknown): string {
  if (value == null || value === "") return "—";
  if (Array.isArray(value))
    return (
      value.map((x) => (typeof x === "object" ? title(x) : x)).join(" · ") ||
      "—"
    );
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return title(value);
  if (typeof value === "string" && /^\d{4}-\d\d-\d\dT/.test(value))
    return new Date(value).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  return String(value);
}
export function money(amount: unknown, currency: string) {
  if (amount == null) return "—";
  return `${(currency || "").toUpperCase()} ${Number(amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}
export function dateInput(v: string) {
  if (!v) return "";
  const date = new Date(v);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
