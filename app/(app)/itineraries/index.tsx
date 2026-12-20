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
import RecordValue from "@/components/RecordValue";
import Popup from "@/components/Popup";
import RecordForm, { type Field } from "@/components/RecordForm";
import Details from "@/components/Details";
import Table from "@/components/Table";
import Filters, { filterRows } from "@/components/Filters";
import Pagination from "@/components/Pagination";
import ErrorMessage from "@/components/Error";
import Skeleton from "@/components/Skeleton";
import StatusBadge from "@/components/StatusBadge";
const forms: Record<string, Field[]> = {
  "Create itinerary": [
    { name: "branch_id", required: true, type: "uuid" },
    { name: "destination_ids", required: true, type: "lines" },
    { name: "hotel_ids", required: true, type: "lines" },
    { name: "transport", type: "uuid" },
    { name: "policy", type: "uuid" },
    { name: "term", type: "uuid" },
    { name: "name", required: true },
    { name: "start_date", required: true, type: "date" },
    { name: "end_date", required: true, type: "date" },
    { name: "adults", required: true, type: "number" },
    { name: "childs", required: true, type: "number" },
    { name: "cover_image_link", type: "url" },
    { name: "images_link", type: "lines" },
    { name: "notes", type: "textarea" },
    { name: "base_price", type: "number" },
    { name: "currency" },
    { name: "inclusions", type: "lines" },
    { name: "exclusions", type: "lines" },
  ],
  "Edit details": [
    { name: "branch_id", required: true, type: "uuid" },
    { name: "destination_ids", required: true, type: "lines" },
    { name: "hotel_ids", required: true, type: "lines" },
    { name: "transport", type: "uuid" },
    { name: "policy", type: "uuid" },
    { name: "term", type: "uuid" },
    { name: "name", required: true },
    { name: "start_date", required: true, type: "date" },
    { name: "end_date", required: true, type: "date" },
    { name: "adults", required: true, type: "number" },
    { name: "childs", required: true, type: "number" },
    { name: "cover_image_link", type: "url" },
    { name: "images_link", type: "lines" },
    { name: "notes", type: "textarea" },
    { name: "base_price", required: true, type: "number" },
    { name: "currency" },
    { name: "inclusions", type: "lines" },
    { name: "exclusions", type: "lines" },
  ],
  "Change status": [
    {
      name: "status",
      required: true,
      choices: ["active", "inactive", "suspended"],
    },
  ],
  "Add day": [
    { name: "day_number", required: true, type: "number" },
    { name: "title" },
    { name: "description", type: "textarea" },
    { name: "starting_point" },
    { name: "ending_point" },
    { name: "distance_km", type: "number" },
    { name: "travel_duration" },
  ],
  "Edit day": [
    { name: "day_number", required: true, type: "number" },
    { name: "title" },
    { name: "description", type: "textarea" },
    { name: "starting_point" },
    { name: "ending_point" },
    { name: "distance_km", type: "number" },
    { name: "travel_duration" },
  ],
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
      if (row.hotels) values.hotel_ids = row.hotels.map((h: Row) => h.id);
      if (
        fields.some((field) =>
          [
            "branch_id",
            "destination_ids",
            "assigned_to",
            "itinerary_id",
          ].includes(field),
        )
      ) {
        const result = await api.get("/itinerary/form-options");
        Object.assign(choices, result.data.data);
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
        result.days = (await api.get(`/day/all/${id}`)).data.data;
        result.package = (await api.get(`/itinerary/me/${id}`)).data.data;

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
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 p-2 text-muted hover:bg-canvas hover:text-primary"
            aria-label="Switch view"
            onClick={() => setGrid(!grid)}
          >
            {grid ? <List size={19} /> : <LayoutGrid size={19} />}
          </button>
          {create && (
            <button
              type="button"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 bg-primary-hover px-4 py-2.5 text-white hover:brightness-110 dark:bg-primary dark:text-sidebar"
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
        <div className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs">
          Record unavailable.{" "}
          <button
            type="button"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 px-2 py-2.5 text-primary hover:bg-canvas"
            onClick={closeDetails}
          >
            Return to list
          </button>
        </div>
      )}
      {preparing && <Skeleton />}
      {!read && (
        <div className="min-w-0 rounded-2xl border border-line bg-panel shadow-xs p-10 text-center text-muted">
          Your access does not include listing records.
          {create && (
            <button
              type="button"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 px-2 py-2.5 text-primary hover:bg-canvas"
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
                className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                required
                name="id"
                placeholder="Record UUID"
                pattern="[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"
              />
              <select
                className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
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
              <button
                type="submit"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
              >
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
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
              onClick={() => reload((n) => n + 1)}
            >
              Try again
            </button>
          ) : !visible.length ? (
            <div className="min-w-0 rounded-2xl border border-line bg-panel shadow-xs p-10 text-center text-muted">
              No matching records.
            </div>
          ) : grid ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {visible.map((row) => (
                <button
                  type="button"
                  key={row.id}
                  className="transition duration-200 active:scale-[.98] min-w-0 rounded-2xl border border-line bg-panel p-0 text-left overflow-hidden hover:-translate-y-1 hover:shadow-lg"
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
                    <span className="text-primary font-medium truncate">
                      {display(row.destinations)}
                    </span>
                    <p className="text-muted line-clamp-2">
                      {row.total_days} days · {row.adults} adults · {row.childs}{" "}
                      children · {row.hotels.length} hotels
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
                "name",
                "destinations",
                "total_days",
                "adults",
                "childs",
                "hotels",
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
        <Popup drawer title={title(selected)} close={() => closeDetails()}>
          <div className="grid min-w-0 grid-cols-1 gap-5">
            <div className="flex flex-wrap items-center gap-3">
              {update && (
                <button
                  type="button"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
                  disabled={preparing}
                  onClick={() => edit("Edit details", selected)}
                >
                  Edit details
                </button>
              )}
              {update && (
                <button
                  type="button"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
                  disabled={preparing}
                  onClick={() => edit("Change status", selected)}
                >
                  Change status
                </button>
              )}
              {create && (
                <button
                  type="button"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
                  disabled={preparing}
                  onClick={() => edit("Add day", {})}
                >
                  Add day
                </button>
              )}
              {can(auth, "itineraries", "delete") && (
                <DeleteRecord
                  label="itinerary"
                  name={title(selected)}
                  remove={() => api.delete(`/itinerary/delete/${selected.id}`)}
                  onDeleted={() => {
                    closeDetails();
                    reload((n) => n + 1);
                  }}
                />
              )}
            </div>
            <Details row={selected} />
            <ErrorMessage text={detailError} />
            <h3 className="text-[15px] font-semibold tracking-tight">
              Route & stays
            </h3>
            <ol>
              {selected.destinations.map((d: Row) => (
                <li key={d.id} className="border-l-2 border-primary pl-4 pb-4">
                  <strong className="font-semibold tracking-tight">
                    {d.visit_order} · <RecordValue row={d} field="title" />
                  </strong>
                  <p className="text-muted">
                    {d.state}, {d.country}
                  </p>
                  {selected.hotels
                    .filter((h: Row) => h.destinations === d.id)
                    .map((h: Row) => (
                      <p className="text-muted" key={h.id}>
                        Check-in {h.checkin_order} ·{" "}
                        <RecordValue row={h} field="name" /> · {h.stars} stars
                      </p>
                    ))}
                </li>
              ))}
            </ol>
            <h3 className="text-[15px] font-semibold tracking-tight">
              Day-by-day itinerary
            </h3>
            {related.days?.length === 0 && (
              <p className="text-muted">No days scheduled.</p>
            )}
            {related.days?.map((day: Row) => (
              <div className="border-l-2 border-primary pl-4" key={day.id}>
                <strong className="font-semibold tracking-tight">
                  Day {day.day_number} · {day.title}
                </strong>
                <p className="text-muted">
                  {day.starting_point} → {day.ending_point}{" "}
                  {day.distance_km != null && `${day.distance_km} km`}{" "}
                  {day.travel_duration}
                </p>
                <div className="whitespace-pre-line">{day.description}</div>
                {update && (
                  <button
                    type="button"
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 px-2 py-2.5 text-primary hover:bg-canvas"
                    onClick={() => edit("Edit day", day)}
                  >
                    Edit day
                  </button>
                )}
              </div>
            ))}
            {["transport", "policy", "term"].map(
              (key) =>
                related.package?.[key] && (
                  <section key={key}>
                    <h3 className="text-[15px] font-semibold tracking-tight capitalize mb-3">
                      {key}
                    </h3>
                    <Details row={related.package[key]} />
                  </section>
                ),
            )}
          </div>
        </Popup>
      )}
      {action && (
        <Popup
          drawer={forms[action].length > 5}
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
          >
            {action === "Edit details" && (
              <p className="text-muted col-span-full">
                Use the current package price before hotel adjustments. The
                server applies the hotel difference once.
              </p>
            )}
          </RecordForm>
        </Popup>
      )}
    </div>
  );
}
