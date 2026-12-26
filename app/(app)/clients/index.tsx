"use client";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { api, message } from "@/api/base_url";
import { useAppSelector } from "@/redux/hooks";
import { toast } from "@/redux/provider";
import { can } from "@/constraints/permissions";
import { title, type Row } from "@/constraints/records";
import DeleteRecord from "@/components/DeleteRecord";
import Popup from "@/components/Popup";
import RecordForm, { type Field } from "@/components/RecordForm";
import RecordValue from "@/components/RecordValue";
import StatusBadge from "@/components/StatusBadge";
import Table from "@/components/Table";
import Filters, { filterRows } from "@/components/Filters";
import Pagination from "@/components/Pagination";
import ErrorMessage from "@/components/Error";
import Skeleton from "@/components/Skeleton";
import { label } from "@/constraints/records";

// Fields shown in the client preview drawer, in exact display order.
const previewFields = [
  "client_type",
  "name",
  "country",
  "company_name",
  "email",
  "phone",
  "gstin",
  "address",
  "city",
  "state",
  "notes",
  "status",
  "created_at",
  "creator_name",
];
const detailFields: Field[] = [
  {
    name: "client_type",
    required: true,
    choices: ["individual", "agent", "corporate"],
  },
  { name: "name", required: true },
  { name: "company_name" },
  { name: "email", type: "email" },
  { name: "phone" },
  { name: "gstin" },
  { name: "address", type: "textarea" },
  { name: "city" },
  { name: "state" },
  { name: "country" },
  { name: "notes", type: "textarea" },
];

const forms: Record<string, Field[]> = {
  "Create client": detailFields,
  "Edit details": detailFields,
  "Change status": [
    { name: "status", required: true, choices: ["active", "inactive"] },
  ],
};
export default function Clients() {
  const auth = useAppSelector((s) => s.auth!);
  const read = can(auth, "clients", "read");
  const create = can(auth, "clients", "create");
  const update = can(auth, "clients", "update");

  const [rows, setRows] = useState<Row[]>([]),
    [loading, setLoading] = useState(read),
    [error, setError] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({}),
    [page, setPage] = useState(1),
    [refresh, reload] = useState(0);
  const filtered = filterRows(rows, filters),
    visible = filtered.slice((page - 1) * 12, page * 12);

  const [action, setAction] = useState(""),
    [initial, setInitial] = useState<Row>({});
  useEffect(() => {
    if (!read) return;
    if (refresh) setPage(1);
    const controller = new AbortController();
    async function get_clients() {
      setLoading(true);
      setError("");
      try {
        const { data } = await api.get("/client/all", {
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
    get_clients();
    return () => controller.abort();
  }, [read, refresh]);
  function edit(mode: string, row: Row = {}) {
    setInitial({ client_type: "individual", ...row });
    setAction(mode);
  }
  async function save_clients(body: Row) {
    if (action === "Create client") await api.post("/client/create", body);
    if (action === "Edit details")
      await api.patch(`/client/update/${initial.id}`, body);
    if (action === "Change status")
      await api.patch(`/client/update/status/${initial.id}`, body);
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
          Clients
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          {create && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => edit("Create client")}
            >
              <Plus size={16} />
              Create client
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
      {!read && (
        <div className="min-w-0 panel p-10 text-center text-muted">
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
              <button
                type="submit"
                className="btn bg-panel hover:bg-hover"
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
            fields={["status", "client_type", "state"]}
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
          ) : (
            <Table
              rows={visible}
              columns={[
                "name",
                "client_type",
                "company_name",
                "phone",
                "email",
                "city",
                "state",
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
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {previewFields.map((key) => {
                const value = selected[key];
                const isWide =
                  key === "address" ||
                  key === "notes" ||
                  String(value || "").length > 60;
                return (
                  <div key={key} className={`min-w-0 ${isWide ? "col-span-full" : ""}`}>
                    <dt className="mb-1 text-xs text-muted">
                      {key === "gstin" ? "GSTIN" : label(key)}
                    </dt>
                    <dd className="break-words whitespace-pre-line font-medium">
                      {key === "status" ? (
                        <StatusBadge status={value} />
                      ) : (
                        <RecordValue row={selected} field={key} />
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
              {update && (
                <button
                  type="button"
                  className="btn bg-panel hover:bg-hover"
                  onClick={() => edit("Edit details", selected)}
                >
                  Edit details
                </button>
              )}
              {update && (
                <button
                  type="button"
                  className="btn bg-panel hover:bg-hover"
                  onClick={() => edit("Change status", selected)}
                >
                  Change status
                </button>
              )}
              {can(auth, "clients", "delete") && (
                <DeleteRecord
                  label="client"
                  name={title(selected)}
                  remove={() => api.delete(`/client/delete/${selected.id}`)}
                  onDeleted={() => {
                    closeDetails();
                    reload((n) => n + 1);
                  }}
                />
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
            fields={forms[action]}
            initial={initial}
            save={save_clients}
            cancel={() => setAction("")}
          ></RecordForm>
        </Popup>
      )}
    </div>
  );
}
