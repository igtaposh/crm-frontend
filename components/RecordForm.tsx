import { useState } from "react";
import { title, label, dateInput, type Row } from "@/constraints/records";
import Input from "./Input";
import Button from "./Button";
import OrderedList from "./OrderedList";
import ErrorMessage from "./Error";
import { message } from "@/api/base_url";
export type Field = {
  name: string;
  required?: boolean;
  type?: string;
  choices?: string[];
  readOnly?: boolean;
};
export default function RecordForm({
  fields,
  initial = {},
  options = {},
  save,
  cancel,
  children,
}: {
  fields: Field[];
  initial?: Row;
  options?: Record<string, Row[]>;
  save: (data: Row) => Promise<void>;
  cancel: () => void;
  children?: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [destinations, setDestinations] = useState<string[]>(
      initial.destination_ids || [],
    ),
    [hotels, setHotels] = useState<string[]>(initial.hotel_ids || []);
  const [permissions, setPermissions] = useState<string[]>([]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget),
      data: Row = {};
    for (const { name, type, required } of fields) {
      const value = String(form.get(name) ?? "");
      if (name === "destination_ids") data[name] = destinations;
      else if (name === "hotel_ids") data[name] = hotels;
      else if (name === "permissions") data[name] = permissions;
      else if (type === "boolean") data[name] = form.has(name);
      else if (type === "lines")
        data[name] = value
          .split("\n")
          .map((x) => x.trim())
          .filter(Boolean);
      else if (value !== "")
        data[name] =
          type === "number"
            ? Number(value)
            : type === "password"
              ? value
              : value.trim();
      else if (
        required &&
        fields.length === 1 &&
        ["assigned_to", "itinerary_id"].includes(name)
      )
        data[name] = null;
      if (required && typeof data[name] === "string" && !data[name]) {
        setError(`Please enter ${label(name)}`);
        return;
      }
      if (
        required &&
        name !== "hotel_ids" &&
        Array.isArray(data[name]) &&
        !data[name].length
      ) {
        setError(`Select at least one item for ${label(name)}`);
        return;
      }
    }
    setBusy(true);
    setError("");
    try {
      await save(data);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
      {children}
      {fields.map(({ name, type, choices, required, readOnly }) => {
        const value = initial[name] ?? "";
        const fieldLabel =
          name === "password_hash" && fields.some((f) => f.name === "password")
            ? "New password"
            : name === "password"
              ? "Current password"
              : label(name);
        const caption = fieldLabel + (required ? " *" : "");
        if (name === "permissions")
          return (
            <fieldset key={name} className="col-span-full">
              <legend>Employee permissions *</legend>
              {[...new Set(options.permissions?.map((p) => p.module))].map(
                (module) => (
                  <div
                    key={module}
                    className="border-line flex flex-wrap items-center gap-3 border-b py-3"
                  >
                    <strong className="font-semibold tracking-tight w-28 capitalize">
                      {module === "quaries" ? "Queries" : module}
                    </strong>
                    {options.permissions
                      .filter((p) => p.module === module)
                      .map((p) => (
                        <label
                          className="min-w-0 text-[13px] font-medium flex gap-1"
                          key={p.id}
                        >
                          <input
                            className="size-4 accent-primary"
                            type="checkbox"
                            onChange={(e) =>
                              setPermissions(
                                e.target.checked
                                  ? [...permissions, p.id]
                                  : permissions.filter((id) => id !== p.id),
                              )
                            }
                          />
                          {p.action}
                        </label>
                      ))}
                  </div>
                ),
              )}
              {!options.permissions?.length && (
                <p className="text-muted">
                  No permission IDs available for this organization.
                </p>
              )}
            </fieldset>
          );
        if (name === "destination_ids" || name === "hotel_ids") {
          const hotel = name === "hotel_ids";
          return (
            <fieldset key={name} className="col-span-full">
              <legend className="mb-2 font-semibold">
                {label(name)} · {hotel ? "Check-in" : "Visit"} order
              </legend>
              <OrderedList
                name={label(name)}
                ids={hotel ? hotels : destinations}
                options={
                  hotel
                    ? options.hotel_ids?.filter((h) =>
                        destinations.includes(h.destinations),
                      )
                    : options.destination_ids
                }
                change={(ids) => {
                  if (hotel) setHotels(ids);
                  else {
                    setDestinations(ids);
                    if (options.hotel_ids)
                      setHotels(
                        hotels.filter((id) =>
                          ids.includes(
                            options.hotel_ids.find((h) => h.id === id)
                              ?.destinations,
                          ),
                        ),
                      );
                  }
                }}
              />
            </fieldset>
          );
        }
        if (type === "boolean")
          return (
            <label
              className="min-w-0 text-[13px] font-medium gap-1.5 flex items-center"
              key={name}
            >
              <input
                className="size-4 accent-primary"
                type="checkbox"
                name={name}
                defaultChecked={!!value}
              />
              {caption}
            </label>
          );
        if (type === "lines" || type === "textarea")
          return (
            <label
              className="min-w-0 text-[13px] font-medium grid content-start gap-1.5 col-span-full"
              key={name}
            >
              {caption}
              {type === "lines" ? " · One per line" : ""}
              <textarea
                className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                name={name}
                rows={4}
                required={required}
                defaultValue={Array.isArray(value) ? value.join("\n") : value}
              />
            </label>
          );
        const clear =
          required &&
          fields.length === 1 &&
          ["itinerary_id", "assigned_to"].includes(name);
        if (choices || options[name])
          return (
            <label
              className="min-w-0 text-[13px] font-medium grid content-start gap-1.5"
              key={name}
            >
              {caption}
              <select
                className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                name={name}
                defaultValue={value}
                required={required && !clear}
              >
                <option value="">{clear ? "Unassigned" : "Select…"}</option>
                {choices?.map((c) => (
                  <option key={c}>{c}</option>
                ))}
                {value &&
                  options[name] &&
                  !options[name].some((o) => o.id === value) && (
                    <option value={value}>{value}</option>
                  )}
                {options[name]?.map((o) => (
                  <option key={o.id} value={o.id}>
                    {title(o)}
                    {o.client_name ? ` · ${o.client_name}` : ""}
                  </option>
                ))}
              </select>
            </label>
          );
        return (
          <Input
            key={name}
            name={name}
            label={fieldLabel + (type === "uuid" ? " ID" : "")}
            type={type === "uuid" ? "text" : type}
            required={required && !clear}
            readOnly={readOnly}
            min={
              type === "number" && !["longitude", "latitude"].includes(name)
                ? 0
                : undefined
            }
            pattern={
              name === "phone"
                ? "[6-9][0-9]{9}"
                : name === "currency"
                  ? "[a-zA-Z]{3}"
                  : type === "uuid"
                    ? "[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"
                    : undefined
            }
            step={
              ["latitude", "longitude", "amount", "distance_km"].includes(name)
                ? "any"
                : undefined
            }
            defaultValue={type === "date" ? dateInput(value) : value}
            placeholder={clear ? "Leave blank to unassign" : undefined}
          />
        );
      })}
      <div className="col-span-full grid min-w-0 grid-cols-1 gap-5">
        <ErrorMessage text={error} />
        <div className="flex flex-wrap items-center gap-3 justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={cancel}
          >
            Cancel
          </Button>
          <Button loading={busy}>Save changes</Button>
        </div>
      </div>
    </form>
  );
}
