"use client";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, LayoutGrid, List } from "lucide-react";
import { api, message } from "@/api/base_url";
import { useAppSelector } from "@/redux/hooks";
import { toast } from "@/redux/provider";
import { can } from "@/constraints/permissions";
import { title, display, money, type Row } from "@/constraints/records";
import DeleteRecord from "@/components/DeleteRecord";
import Popup from "@/components/Popup";
import RecordForm, { type Field } from "@/components/RecordForm";
import Table from "@/components/Table";
import Filters, { filterRows } from "@/components/Filters";
import Pagination from "@/components/Pagination";
import ErrorMessage from "@/components/Error";
import Skeleton from "@/components/Skeleton";
import { itineraryFields } from "./fields";
import StatusBadge from "@/components/StatusBadge";
const dayFields: Field[] = [
  { name: "day_number", required: true, type: "number" },
  { name: "title" },
  { name: "description", type: "textarea" },
  { name: "starting_point" },
  { name: "ending_point" },
  { name: "distance_km", type: "number" },
  { name: "travel_duration" },
];
const forms: Record<string, Field[]> = {
  "Create itinerary": itineraryFields(),
  "Edit details": itineraryFields(),
  "Change status": [
    {
      name: "status",
      required: true,
      choices: ["active", "inactive", "suspended"],
    },
  ],
  "Add day": dayFields,
  "Edit day": dayFields,
};
export default function Itineraries() {
  const auth = useAppSelector((s) => s.auth!);
  const read = can(auth, "itineraries", "read");
  const create = can(auth, "itineraries", "create");
  const update = can(auth, "itineraries", "update");

  const [rows, setRows] = useState<Row[]>([]),
    [loading, setLoading] = useState(read),
    [error, setError] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({}),
    [page, setPage] = useState(1),
    [refresh, reload] = useState(0);
  const filtered = filterRows(rows, filters),
    visible = filtered.slice((page - 1) * 12, page * 12);
  const [grid, setGrid] = useState(true);

  const [action, setAction] = useState(""),
    [options, setOptions] = useState<Record<string, Row[]>>({}),
    [initial, setInitial] = useState<Row>({}),
    [preparing, setPreparing] = useState(false);
  const [related, setRelated] = useState<Row>({}),
    [detailError, setDetailError] = useState("");
  useEffect(() => {
    if (!read) return;
    if (refresh) setPage(1);
    const controller = new AbortController();
    async function get_itineraries() {
      setLoading(true);
      setError("");
      try {
        const { data } = await api.get("/itinerary/all", {
          signal: controller.signal,
        });
        setRows(data.data);
      } catch (err) {
        if (!controller.signal.aborted) {
          if (
            (err as { response?: { status: number } }).response?.status === 404
          )
            setRows([]);
          else setError(message(err));
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    get_itineraries();
    return () => controller.abort();
  }, [read, refresh]);
  async function edit(mode: string, row: Row = {}) {
    setPreparing(true);
    const choices: Record<string, Row[]> = {};
    const fields = forms[mode].map((f) => f.name);
    try {
      const values = { ...row };
      if (row.destinations)
        values.destination_ids = row.destinations.map(
          (d: Row) => d.destination_id || d.id,
        );
      if (fields.includes("destination_ids")) {
        values.currency = (row.currency || "INR").toUpperCase();
        values.base_price = row.base_price ?? 0;
        const result = await api.get("/itinerary/form-options");
        Object.assign(choices, result.data.data);
        if (row.id) {
          const details = (await api.get(`/itinerary/me/${row.id}`)).data.data;
          values.days = details.days || [];
          for (const [key, saved] of [
            ["policy_ids", details.policies || []],
            ["term_ids", details.terms || []],
          ] as const) {
            values[key] = saved.map((item: Row) => item.id);
            const available = choices[key] || [];
            choices[key] = [...available];
            for (const item of saved) {
              if (!available.some((option) => option.id === item.id))
                choices[key].push({
                  ...item,
                  title: `${item.title} (unavailable)`,
                });
            }
          }
        }
      }
      setOptions(choices);
      setInitial(values);
      setAction(mode);
    } catch (err) {
      setError(message(err));
      closeDetails();
    } finally {
      setPreparing(false);
    }
  }
  async function save_itineraries(body: Row) {
    if (action === "Create itinerary")
      await api.post("/itinerary/create", body);
    if (action === "Edit details")
      await api.patch(`/itinerary/update/${initial.id}`, body);
    if (action === "Change status")
      await api.patch(`/itinerary/update/status/${initial.id}`, body);
    if (action === "Add day" && selected) body.itinerary_id = selected.id;
    if (action === "Add day") await api.post("/day/create", body);
    if (action === "Edit day")
      await api.patch(`/day/update/${initial.id}`, body);
    setAction("");
    closeDetails();
    toast("Changes saved");
    reload((n) => n + 1);
  }
  const record_id = useSearchParams().get("id");
  const selected = read ? rows.find((row) => row.id === record_id) : undefined;
  function open(row: Row) {
    window.history.pushState(null, "", `?id=${row.id}`);
  }
  function closeDetails() {
    window.history.replaceState(null, "", window.location.pathname);
  }

  useEffect(() => {
    if (!selected) return;
    let active = true;
    setRelated({});
    setDetailError("");
    const id = selected.id;
    async function load_details() {
      try {
        const result: Row = {};

        result.package = (await api.get(`/itinerary/me/${id}`)).data.data;

        result.days = result.package.days || [];
        if (active) setRelated(result);
      } catch (e) {
        if (active) setDetailError(message(e));
      }
    }
    load_details();
    return () => {
      active = false;
    };
  }, [selected]);

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <h1 className="font-semibold tracking-tight text-2xl md:text-[27px]">
          Itineraries
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Switch view"
            onClick={() => setGrid(!grid)}
          >
            {grid ? <List size={19} /> : <LayoutGrid size={19} />}
          </button>
          {create && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={preparing}
              onClick={() => edit("Create itinerary")}
            >
              <Plus size={16} />
              Create itinerary
            </button>
          )}
        </div>
      </div>
      <ErrorMessage text={error} />
      {read && record_id && !selected && !loading && !error && (
        <div className="min-w-0 panel p-5 shadow-xs">
          Record unavailable.{" "}
          <button
            type="button"
            className="btn border-line shadow-none hover:bg-hover"
            onClick={closeDetails}
          >
            Return to list
          </button>
        </div>
      )}
      {preparing && <Skeleton />}
      {!read && (
        <div className="min-w-0 panel p-10 text-center text-muted">
          Your access does not include listing records.
          {create && (
            <button
              type="button"
              className="btn border-line shadow-none hover:bg-hover"
              onClick={() => edit("Add day")}
            >
              Add day by itinerary ID
            </button>
          )}
          {update && (
            <form
              className="flex flex-wrap items-center gap-3 mt-4 justify-center"
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                edit(String(form.get("operation")), { id: form.get("id") });
              }}
            >
              <input
                className="min-w-0 max-w-full border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                required
                name="id"
                placeholder="Record UUID"
                pattern="[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"
              />
              <select
                className="min-w-0 max-w-full border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                name="operation"
                aria-label="Operation"
              >
                {Object.keys(forms)
                  .filter(
                    (mode) =>
                      !mode.startsWith("Create") &&
                      mode !== "Add day" &&
                      mode !== "Edit day",
                  )
                  .map((mode) => (
                    <option key={mode}>{mode}</option>
                  ))}
              </select>
              <button type="submit" className="btn bg-panel hover:bg-hover">
                Continue
              </button>
            </form>
          )}
        </div>
      )}
      {read && (
        <>
          <Filters
            fields={["status", "destinations"]}
            rows={rows}
            filters={filters}
            change={(f) => {
              setFilters(f);
              setPage(1);
            }}
          />
          {loading ? (
            <Skeleton />
          ) : error ? (
            <button
              type="button"
              className="btn bg-panel hover:bg-hover"
              onClick={() => reload((n) => n + 1)}
            >
              Try again
            </button>
          ) : !visible.length ? (
            <div className="min-w-0 panel p-10 text-center text-muted">
              No matching records.
            </div>
          ) : grid ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {visible.map((row) => (
                <button
                  type="button"
                  key={row.id}
                  className="transition duration-200 active:scale-[.98] min-w-0 panel p-0 text-left overflow-hidden hover:-translate-y-1 hover:shadow-lg"
                  onClick={() => open(row)}
                >
                  <img
                    onError={(e) => {
                      if (!e.currentTarget.src.endsWith("/summit.jpg"))
                        e.currentTarget.src = "/summit.jpg";
                    }}
                    className="w-full h-44 object-cover bg-soft"
                    referrerPolicy="no-referrer"
                    src={row.cover_image_link || "/summit.jpg"}
                    alt=""
                  />
                  <div className="p-4 grid gap-2">
                    <div className="flex flex-wrap items-center gap-3 justify-between">
                      <h2 className="text-lg font-semibold tracking-tight truncate">
                        {title(row)}
                      </h2>
                      <StatusBadge status={row.status} />
                    </div>
                    <span className="text-primary-hover font-medium truncate">
                      {display(row.destinations)}
                    </span>
                    <p className="text-muted line-clamp-2">
                      {row.total_days
                        ? `${row.total_days} planned days`
                        : "No days planned"}
                    </p>
                    {row.base_price != null && (
                      <strong className="font-semibold tracking-tight">
                        {money(row.base_price, row.currency)}
                      </strong>
                    )}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <Table
              rows={visible}
              columns={[
                "slug",
                "destinations",
                "total_days",
                "base_price",
                "status",
              ]}
              open={open}
            />
          )}
          <Pagination page={page} total={filtered.length} change={setPage} />
        </>
      )}
      {selected && (
        <Popup
          drawer
          title={selected.slug || selected.name}
          close={() => closeDetails()}
        >
          <div className="grid min-w-0 grid-cols-1 gap-5">
            <img
              className="-mx-5 -mt-5 w-[calc(100%+2.5rem)] h-64 object-cover bg-soft sm:-mx-6 sm:-mt-6 sm:w-[calc(100%+3rem)]"
              src={selected.cover_image_link || "/summit.jpg"}
              alt={`${selected.slug || selected.name} cover`}
            />
            <ErrorMessage text={detailError} />
            <section className="grid grid-cols-2 gap-3 text-sm">
              <p>
                <span className="text-muted">Name</span>
                <br />
                <strong>{selected.name || "—"}</strong>
              </p>
              <p>
                <span className="text-muted">Base price</span>
                <br />
                <strong>{money(selected.base_price, selected.currency)}</strong>
              </p>
              <p>
                <span className="text-muted">Currency</span>
                <br />
                <strong>
                  {String(selected.currency || "—").toUpperCase()}
                </strong>
              </p>
              <p>
                <span className="text-muted">Status</span>
                <br />
                <StatusBadge status={selected.status} />
              </p>
              <p>
                <span className="text-muted">Updated at</span>
                <br />
                <strong>{display(selected.updated_at)}</strong>
              </p>
              <p>
                <span className="text-muted">Created at</span>
                <br />
                <strong>{display(selected.created_at)}</strong>
              </p>
            </section>
            <section className="grid gap-2">
              <h3 className="font-semibold">Destinations</h3>
              <ol className="grid gap-2">
                {(selected.destinations || []).map((d: Row) => (
                  <li key={d.id} className="border-l-2 border-primary pl-3">
                    <strong>
                      {d.visit_order}. {d.title || d.name}
                    </strong>
                    <p className="text-sm text-muted">
                      {[d.state, d.country].filter(Boolean).join(", ")}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
            {selected.images_link?.length > 0 && (
              <section className="grid gap-2">
                <h3 className="font-semibold">
                  Gallery images{" "}
                  <span className="text-sm font-normal text-muted">
                    Tap an image to view
                  </span>
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {selected.images_link.map((url: string) => (
                    <a key={url} href={url} target="_blank" rel="noreferrer">
                      <img
                        className="h-32 w-full object-cover"
                        src={url}
                        alt="Itinerary gallery"
                      />
                    </a>
                  ))}
                </div>
              </section>
            )}
            <section className="grid gap-3 sm:grid-cols-2">
              {["inclusions", "exclusions"].map((key) => (
                <details
                  key={key}
                  className="border-2 border-strong bg-panel shadow-sm"
                >
                  <summary className="cursor-pointer px-3 py-2 font-semibold capitalize hover:bg-hover">
                    {key} · {(selected[key] || []).length}
                  </summary>
                  <ul className="list-disc border-t border-line px-8 py-3 text-sm text-muted">
                    {(selected[key] || []).length ? (
                      (selected[key] || []).map((item: string) => (
                        <li key={item}>{item}</li>
                      ))
                    ) : (
                      <li>None listed</li>
                    )}
                  </ul>
                </details>
              ))}
            </section>
            {["terms", "policies"].map((key) => {
              const items = related.package?.[key] || [];
              return (
                <details
                  key={key}
                  className="border-2 border-strong bg-panel shadow-sm"
                >
                  <summary className="cursor-pointer px-3 py-2 font-semibold hover:bg-hover">
                    {key === "policies" ? "Privacy policies" : "Terms"} ·{" "}
                    {items.length}
                  </summary>
                  <div className="grid gap-2 border-t border-line p-3">
                    {items.length ? (
                      items.map((item: Row) => (
                        <details
                          key={item.id}
                          className="border border-line p-3"
                        >
                          <summary className="cursor-pointer font-medium">
                            {item.title ||
                              (key === "policies" ? "Privacy policy" : "Term")}
                          </summary>
                          <p className="mt-2 whitespace-pre-line text-sm text-muted">
                            {item.description || "No description provided."}
                          </p>
                        </details>
                      ))
                    ) : (
                      <p className="text-sm text-muted">None listed.</p>
                    )}
                  </div>
                </details>
              );
            })}
            <details className="border-2 border-strong bg-panel shadow-sm">
              <summary className="cursor-pointer px-3 py-2 font-semibold hover:bg-hover">
                Day-by-day itinerary · {related.days?.length || 0}
              </summary>
              <div className="grid gap-3 border-t border-line p-3">
                {related.days?.length === 0 && (
                  <p className="text-muted">No days scheduled.</p>
                )}
                {related.days?.map((day: Row) => (
                  <div className="border-l-2 border-primary pl-4" key={day.id}>
                    <strong>
                      Day {day.day_number} · {day.title}
                    </strong>
                    <p className="text-muted">
                      {[day.starting_point, day.ending_point]
                        .filter(Boolean)
                        .join(" → ")}{" "}
                      {day.distance_km != null && `${day.distance_km} km`}{" "}
                      {day.travel_duration}
                    </p>
                    <div className="whitespace-pre-line">{day.description}</div>
                    {update && (
                      <button
                        type="button"
                        className="btn border-line shadow-none hover:bg-hover mt-2"
                        onClick={() => edit("Edit day", day)}
                      >
                        Edit day
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </details>
            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
              {can(auth, "itineraries", "delete") && (
                <DeleteRecord
                  label="itinerary"
                  name={selected.slug || selected.name}
                  remove={() => api.delete(`/itinerary/delete/${selected.id}`)}
                  onDeleted={() => {
                    closeDetails();
                    reload((n) => n + 1);
                  }}
                />
              )}
              {update && (
                <button
                  type="button"
                  className="btn bg-panel hover:bg-hover"
                  disabled={preparing}
                  onClick={() => edit("Edit details", selected)}
                >
                  Update
                </button>
              )}
              {update && selected.status !== "inactive" && (
                <button
                  type="button"
                  className="btn bg-panel hover:bg-hover"
                  disabled={preparing}
                  onClick={() => {
                    setInitial(selected);
                    setAction("Change status");
                  }}
                >
                  Make inactive
                </button>
              )}
              {create && (
                <button
                  type="button"
                  className="btn bg-panel hover:bg-hover"
                  disabled={preparing}
                  onClick={() =>
                    edit("Add day", {
                      day_number:
                        Math.max(
                          0,
                          ...(related.days || []).map(
                            (day: Row) => day.day_number,
                          ),
                        ) + 1,
                    })
                  }
                >
                  Add day
                </button>
              )}
            </div>
          </div>
        </Popup>
      )}
      {action && (
        <Popup
          drawer={
            action.startsWith("Create ") ||
            action === "Edit details" ||
            forms[action].length > 5
          }
          title={action}
          close={() => setAction("")}
        >
          <RecordForm
            imagePurpose="itineraries"
            fields={
              action === "Add day" && !selected
                ? [
                    { name: "itinerary_id", type: "uuid", required: true },
                    ...forms[action],
                  ]
                : forms[action]
            }
            initial={initial}
            options={options}
            save={save_itineraries}
            cancel={() => setAction("")}
          />
        </Popup>
      )}
    </div>
  );
}
