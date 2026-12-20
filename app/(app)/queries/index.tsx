"use client";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { api, message } from "@/api/base_url";
import { useAppSelector } from "@/redux/hooks";
import { toast } from "@/redux/provider";
import { can, canPay } from "@/constraints/permissions";
import { title, type Row } from "@/constraints/records";
import DeleteRecord from "@/components/DeleteRecord";
import Button from "@/components/Button";
import Popup from "@/components/Popup";
import RecordForm, { type Field } from "@/components/RecordForm";
import Details from "@/components/Details";
import Table from "@/components/Table";
import Filters, { filterRows } from "@/components/Filters";
import Pagination from "@/components/Pagination";
import ErrorMessage from "@/components/Error";
import Skeleton from "@/components/Skeleton";
import PaymentForm from "@/components/PaymentForm";
import Link from "next/link";
import Bookings from "./Bookings";
const tripFields: Field[] = [
  { name: "date_from", required: true, type: "date" },
  { name: "date_to", required: true, type: "date" },
  { name: "adults", required: true, type: "number" },
  { name: "childs", required: true, type: "number" },
  { name: "destination_ids", required: true },
];

const forms: Record<string, Field[]> = {
  "Create query": [
    { name: "client", required: true, type: "uuid" },
    ...tripFields,
  ],
  "Edit details": [
    ...tripFields,
    { name: "pickup_location" },
    { name: "drop_location" },
    { name: "remark", type: "textarea" },
  ],
  "Change status": [
    {
      name: "status",
      required: true,
      choices: ["pending", "confirmed", "ongoing", "completed", "cancelled"],
    },
  ],
  "Update price": [
    { name: "sub_total", type: "number" },
    { name: "discount", type: "number" },
    { name: "tax_amount", type: "number" },
    { name: "currency" },
  ],
  "Assign representative": [
    { name: "assigned_to", required: true, type: "uuid" },
  ],
  "Assign itinerary": [{ name: "itinerary_id", required: true, type: "uuid" }],
};
export default function Queries() {
  const auth = useAppSelector((s) => s.auth!);
  const read = can(auth, "quaries", "read");
  const router = useRouter();
  const create = can(auth, "quaries", "create");
  const update = can(auth, "quaries", "update");

  const [archived, setArchived] = useState(false);
  const [rows, setRows] = useState<Row[]>([]),
    [loading, setLoading] = useState(read),
    [error, setError] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({}),
    [page, setPage] = useState(1),
    [refresh, reload] = useState(0);
  const filtered = filterRows(rows, filters),
    visible = filtered.slice((page - 1) * 12, page * 12);
  const [pay, setPay] = useState(false);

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
    async function get_queries() {
      setLoading(true);
      setError("");
      try {
        const { data } = await api.get(
          archived ? "/quary/all?archived=true" : "/quary/all",
          {
            signal: controller.signal,
          },
        );
        setRows(
          data.data.quaries.map((q: Row) => ({
            ...q,
            destinations: data.data.destinations.filter(
              (d: Row) => d.quary_id === q.id,
            ),
          })),
        );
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
    get_queries();
    return () => controller.abort();
  }, [read, refresh, archived]);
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
      if (mode === "Update price")
        values.currency = (row.currency || "INR").toUpperCase();
      if (mode === "Update price" && row.itinerary_id) delete values.sub_total;
      if (
        fields.some((field) =>
          ["destination_ids", "assigned_to", "itinerary_id"].includes(field),
        )
      ) {
        const result = await api.get("/quary/form-options");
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
  async function save_queries(body: Row) {
    if (action === "Create query" || action === "Edit details") {
      body.travel_month = new Date(
        `${body.date_from}T12:00:00`,
      ).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    }
    if (action === "Create query") {
      const result = await api.post("/quary/create", body);
      setAction("");
      router.push(`/queries/${result.data.data.id}`);
      return;
    }
    if (action === "Edit details")
      await api.patch(`/quary/update/${initial.id}`, body);
    if (action === "Change status")
      await api.patch(`/quary/update/status/${initial.id}`, body);
    if (action === "Update price")
      await api.patch(`/quary/update/price/${initial.id}`, body);
    if (action === "Assign representative")
      await api.patch(`/quary/assign/${initial.id}`, body);
    if (action === "Assign itinerary")
      await api.patch(`/quary/assign/itinerary/${initial.id}`, body);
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
        if (!selected?.deleted_at)
          result.query = (await api.get(`/quary/me/${id}`)).data.data;
        if (can(auth, "payments", "read")) {
          result.balance = (await api.get(`/payment/all/${id}`)).data.data;
          result.payments = (await api.get("/payment/all")).data.data.filter(
            (p: Row) => p.quary_id === id,
          );
        }
        if (can(auth, "invoices", "read"))
          result.invoices = (await api.get(`/invoice/quary/${id}`)).data.data;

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
          {archived ? "Deleted queries" : "Queries"}
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          {read && (
            <Button
              variant="outline"
              onClick={() => {
                closeDetails();
                setRows([]);
                setPage(1);
                setFilters({});
                setArchived(!archived);
              }}
            >
              {archived ? "Active queries" : "Deleted queries"}
            </Button>
          )}
          {create && !archived && (
            <button
              type="button"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 bg-primary-hover px-4 py-2.5 text-white hover:brightness-110 dark:bg-primary dark:text-sidebar"
              disabled={preparing}
              onClick={() => edit("Create query", { adults: 2, childs: 0 })}
            >
              <Plus size={16} />
              Create query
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
            fields={["status", "payment_status", "branch_name", "from", "to"]}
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
                "quary_no",
                "client_name",
                "destinations",
                "date_from",
                "date_to",
                "total_passengers",
                "creator_name",
                "assigned_user_name",
                "final_amount",
                "payment_status",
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
            {selected.deleted_at ? (
              <p className="text-sm text-danger">
                This query is no longer available. Its booking and billing
                history is read-only.
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  className="rounded-lg bg-primary-hover px-4 py-2.5 text-sm font-semibold text-white"
                  href={`/queries/${selected.id}`}
                >
                  Open planner
                </Link>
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
                {update &&
                  selected.status === "pending" &&
                  !selected.payment_method && (
                    <button
                      type="button"
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
                      disabled={preparing}
                      onClick={() => edit("Update price", selected)}
                    >
                      Update price
                    </button>
                  )}
                {update && (
                  <button
                    type="button"
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
                    disabled={preparing}
                    onClick={() => edit("Assign representative", selected)}
                  >
                    Assign representative
                  </button>
                )}
                {update && (
                  <button
                    type="button"
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
                    disabled={preparing}
                    onClick={() => edit("Assign itinerary", selected)}
                  >
                    Assign itinerary
                  </button>
                )}
                {canPay(auth) && (
                  <button
                    type="button"
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 bg-primary-hover px-4 py-2.5 text-white hover:brightness-110 dark:bg-primary dark:text-sidebar"
                    onClick={() => setPay(true)}
                  >
                    Record payment
                  </button>
                )}
                {can(auth, "quaries", "delete") && (
                  <DeleteRecord
                    label="query"
                    name={title(selected)}
                    remove={() => api.delete(`/quary/delete/${selected.id}`)}
                    onDeleted={() => {
                      closeDetails();
                      reload((n) => n + 1);
                    }}
                  />
                )}
              </div>
            )}
            <Bookings
              key={selected.id}
              id={selected.id}
              update={can(auth, "bookings", "create") && !selected.deleted_at}
            />
            <Details row={selected} />
            <ErrorMessage text={detailError} />
            {related.query?.client && (
              <>
                <h3 className="text-[15px] font-semibold tracking-tight">
                  Client
                </h3>
                <Details row={related.query.client} />
              </>
            )}
            {related.query?.itinerary && (
              <>
                <h3 className="text-[15px] font-semibold tracking-tight">
                  Itinerary
                </h3>
                <Details row={related.query.itinerary} />
              </>
            )}
            {related.balance && (
              <>
                <h3 className="text-[15px] font-semibold tracking-tight">
                  Current payment summary
                </h3>
                <Details row={related.balance} />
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
      {pay && (
        <PaymentForm
          query={selected || undefined}
          close={() => setPay(false)}
          success={() => {
            setPay(false);
            closeDetails();
            reload((n) => n + 1);
          }}
        />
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
            fields={
              action === "Update price" && initial.itinerary_id
                ? forms[action].filter((f) => f.name !== "sub_total")
                : forms[action]
            }
            initial={initial}
            options={options}
            submitLabel={action === "Create query" ? "Create query" : undefined}
            save={save_queries}
            cancel={() => setAction("")}
          >
            {action === "Edit details" && initial.client_name && (
              <p className="col-span-full text-sm font-medium">
                {initial.client_name}
              </p>
            )}
            {action === "Update price" && (
              <p className="text-muted col-span-full">
                With a linked itinerary, the server uses its price. Otherwise
                enter the subtotal.
              </p>
            )}
          </RecordForm>
        </Popup>
      )}
    </div>
  );
}
