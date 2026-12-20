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
import Details from "@/components/Details";
import Table from "@/components/Table";
import Filters, { filterRows } from "@/components/Filters";
import Pagination from "@/components/Pagination";
import ErrorMessage from "@/components/Error";
import Skeleton from "@/components/Skeleton";
import StatusBadge from "@/components/StatusBadge";
const forms: Record<string, Field[]> = {
  "Create vehicle": [
    { name: "branch_id", type: "uuid" },
    { name: "operator", required: true, type: "uuid" },
    { name: "vehicle_type", required: true },
    { name: "vehicle_name", required: true },
    { name: "vehicle_number", required: true },
    { name: "location" },
    { name: "destination_from" },
    { name: "destination_to" },
    { name: "phone" },
    { name: "stars", type: "number" },
    { name: "cover_image_link", required: true, type: "url" },
    { name: "images_link", type: "lines" },
    { name: "price_valid_from", required: true, type: "date" },
    { name: "price_valid_to", required: true, type: "date" },
    { name: "base_price", type: "number" },
    { name: "currency" },
    { name: "description", type: "textarea" },
  ],
  "Edit details": [
    { name: "branch_id", type: "uuid" },
    { name: "operator", required: true, type: "uuid" },
    { name: "vehicle_type", required: true },
    { name: "vehicle_name", required: true },
    { name: "vehicle_number", required: true },
    { name: "location" },
    { name: "destination_from" },
    { name: "destination_to" },
    { name: "phone" },
    { name: "stars", required: true, type: "number" },
    { name: "cover_image_link", required: true, type: "url" },
    { name: "images_link", type: "lines" },
    { name: "description", type: "textarea" },
  ],
  "Change status": [
    { name: "status", required: true, choices: ["active", "inactive"] },
  ],
  "Update price": [
    { name: "base_price", required: true, type: "number" },
    { name: "currency" },
    { name: "price_valid_from", required: true, type: "date" },
    { name: "price_valid_to", required: true, type: "date" },
  ],
};
export default function Transports() {
  const auth = useAppSelector((s) => s.auth!);
  const read = can(auth, "transports", "read");
  const create = can(auth, "transports", "create");
  const update = can(auth, "transports", "update");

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
  useEffect(() => {
    if (!read) return;
    if (refresh) setPage(1);
    const controller = new AbortController();
    async function get_transports() {
      setLoading(true);
      setError("");
      try {
        const { data } = await api.get("/transport/all", {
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
    get_transports();
    return () => controller.abort();
  }, [read, refresh]);
  async function edit(mode: string, row: Row = {}) {
    setPreparing(true);
    const choices: Record<string, Row[]> = {};
    const fields = forms[mode].map((f) => f.name);
    try {
      const values = { ...row };
      if (fields.includes("branch_id") && can(auth, "branches", "read"))
        choices.branch_id = (await api.get("/branch/all")).data.data;
      if (fields.includes("operator") && can(auth, "operators", "read"))
        choices.operator = (await api.get("/transport-operator/all")).data.data;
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
  async function save_transports(body: Row) {
    if (action === "Create vehicle") await api.post("/transport/create", body);
    if (action === "Edit details")
      await api.patch(`/transport/update/${initial.id}`, body);
    if (action === "Change status")
      await api.patch(`/transport/update/status/${initial.id}`, body);
    if (action === "Update price")
      await api.patch(`/transport/update/price/${initial.id}`, body);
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

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <h1 className="font-semibold tracking-tight text-2xl md:text-[27px]">
          Transports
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
              onClick={() => edit("Create vehicle")}
            >
              <Plus size={16} />
              Create vehicle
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
            fields={["status", "vehicle_type", "location"]}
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
                      {row.vehicle_type} · {row.vehicle_number}
                    </span>
                    <p className="text-muted line-clamp-2">
                      {row.location} · {row.destination_from} →{" "}
                      {row.destination_to}
                      <br />
                      {display(row.price_valid_from)} –{" "}
                      {display(row.price_valid_to)}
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
                "vehicle_name",
                "vehicle_type",
                "vehicle_number",
                "location",
                "destination_from",
                "destination_to",
                "base_price",
                "price_valid_from",
                "price_valid_to",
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
              {update && (
                <button
                  type="button"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
                  disabled={preparing}
                  onClick={() => edit("Update price", selected)}
                >
                  Update price
                </button>
              )}
              {can(auth, "transports", "delete") && (
                <DeleteRecord
                  label="vehicle"
                  name={title(selected)}
                  remove={() => api.delete(`/transport/delete/${selected.id}`)}
                  onDeleted={() => {
                    closeDetails();
                    reload((n) => n + 1);
                  }}
                />
              )}
            </div>
            <Details row={selected} />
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
            imagePurpose="transports"
            fields={forms[action]}
            initial={initial}
            options={options}
            save={save_transports}
            cancel={() => setAction("")}
          >
            {action === "Update price" && (
              <p className="text-muted col-span-full">
                Current price · {money(initial.base_price, initial.currency)}.
                Changes can affect linked itineraries. The server applies the
                difference.
              </p>
            )}
          </RecordForm>
        </Popup>
      )}
    </div>
  );
}
