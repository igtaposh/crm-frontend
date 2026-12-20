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
import Details from "@/components/Details";
import Table from "@/components/Table";
import Filters, { filterRows } from "@/components/Filters";
import Pagination from "@/components/Pagination";
import ErrorMessage from "@/components/Error";
import Skeleton from "@/components/Skeleton";
const forms: Record<string, Field[]> = {
  "Create client": [
    { name: "branch_id", type: "uuid" },
    { name: "client_type", choices: ["individual", "agent", "corporate"] },
    { name: "name", required: true },
    { name: "company_name" },
    { name: "email", type: "email" },
    { name: "phone" },
    { name: "gstin" },
    { name: "address", type: "textarea" },
    { name: "city", required: true },
    { name: "state", required: true },
    { name: "country" },
    { name: "notes", type: "textarea" },
  ],
  "Edit details": [
    { name: "branch_id", type: "uuid" },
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
    { name: "city", required: true },
    { name: "state", required: true },
    { name: "country" },
    { name: "notes", type: "textarea" },
  ],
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
    [options, setOptions] = useState<Record<string, Row[]>>({}),
    [initial, setInitial] = useState<Row>({}),
    [preparing, setPreparing] = useState(false);
  const [related, setRelated] = useState<Row>({}),
    [detailError, setDetailError] = useState("");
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
  async function edit(mode: string, row: Row = {}) {
    setPreparing(true);
    const choices: Record<string, Row[]> = {};
    const fields = forms[mode].map((f) => f.name);
    try {
      const values = { ...row };
      if (fields.includes("branch_id") && can(auth, "branches", "read"))
        choices.branch_id = (await api.get("/branch/all")).data.data;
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

  useEffect(() => {
    if (!selected) return;
    let active = true;
    setRelated({});
    setDetailError("");
    const id = selected.id;
    async function load_details() {
      try {
        const result: Row = {};
        if (can(auth, "quaries", "read"))
          result.queries = (await api.get(`/quary/all/${id}`)).data.data;
        if (can(auth, "invoices", "read"))
          result.invoices = (await api.get(`/invoice/client/${id}`)).data.data;
        if (result.queries && can(auth, "payments", "read"))
          result.payments = (await api.get("/payment/all")).data.data.filter(
            (p: Row) => result.queries.some((q: Row) => q.id === p.quary_id),
          );

        if (active) setRelated(result);
      } catch (e) {
        if (active) setDetailError(message(e));
      }
    }
    load_details();
    return () => {
      active = false;
    };
  }, [selected, auth]);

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
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 bg-primary-hover px-4 py-2.5 text-white hover:brightness-110 dark:bg-primary dark:text-sidebar"
              disabled={preparing}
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
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
              onClick={() => reload((n) => n + 1)}
            >
              Try again
            </button>
          ) : !visible.length ? (
            <div className="min-w-0 rounded-2xl border border-line bg-panel shadow-xs p-10 text-center text-muted">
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
            <Details row={selected} />
            <ErrorMessage text={detailError} />
            {related.queries && (
              <>
                <h3 className="text-[15px] font-semibold tracking-tight">
                  Queries
                </h3>
                <Table
                  rows={related.queries}
                  columns={[
                    "quary_no",
                    "status",
                    "final_amount",
                    "payment_status",
                  ]}
                  open={(q) => location.assign(`/queries?id=${q.id}`)}
                />
              </>
            )}
            {related.payments && (
              <>
                <h3 className="text-[15px] font-semibold tracking-tight">
                  Transaction history
                </h3>
                <Table
                  rows={related.payments}
                  columns={["payment_no", "type", "amount", "status"]}
                />
              </>
            )}
            {related.invoices && (
              <>
                <h3 className="text-[15px] font-semibold tracking-tight">
                  Invoices
                </h3>
                <Table
                  rows={related.invoices}
                  columns={["payment_no", "amount", "due_amount", "created_at"]}
                  open={(invoice) =>
                    location.assign(`/invoices?id=${invoice.id}`)
                  }
                />
              </>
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
            fields={forms[action]}
            initial={initial}
            options={options}
            save={save_clients}
            cancel={() => setAction("")}
          ></RecordForm>
        </Popup>
      )}
    </div>
  );
}
