"use client";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CalendarDays,
  Download,
  Moon,
  Phone,
  Plus,
  Sun,
  UserRound,
  UsersRound,
  WalletCards,
} from "lucide-react";
import { api, message } from "@/api/base_url";
import { useAppSelector } from "@/redux/hooks";
import { toast } from "@/redux/provider";
import { allowed, can, canPay } from "@/constraints/permissions";
import { title, money, display, type Row } from "@/constraints/records";
import DeleteRecord from "@/components/DeleteRecord";
import Button from "@/components/Button";
import Popup from "@/components/Popup";
import RecordForm, { type Field } from "@/components/RecordForm";
import Input from "@/components/Input";
import ProgressBar from "@/components/ProgressBar";
import Table from "@/components/Table";
import Filters, { filterRows } from "@/components/Filters";
import Pagination from "@/components/Pagination";
import ErrorMessage from "@/components/Error";
import Skeleton from "@/components/Skeleton";
import PaymentForm from "@/components/PaymentForm";
import StatusBadge from "@/components/StatusBadge";
import Link from "next/link";
import Bookings from "./Bookings";

function formatTripDate(value?: string) {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

async function downloadInvoicePdf(invoice: Row) {
  const directUrl = invoice.pdf_url || invoice.download_url || invoice.file_url;
  if (directUrl) {
    const link = document.createElement("a");
    link.href = directUrl;
    link.download = `${invoice.invoice_no || "invoice"}.pdf`;
    link.click();
    return;
  }
  const response = await api.get(`/invoice/download/${invoice.id}`, {
    responseType: "blob",
  });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${invoice.invoice_no || "invoice"}.pdf`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function SummaryCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  icon: typeof CalendarDays;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 border-2 border-strong bg-panel px-3 py-3 shadow-sm">
      <span className="grid size-9 shrink-0 place-items-center border-2 border-strong bg-soft text-primary-hover">
        <Icon size={17} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
          {label}
        </p>
        <p className="truncate text-sm font-semibold text-ink">{value}</p>
      </div>
    </div>
  );
}
const tripFields: Field[] = [
  { name: "date_from", required: true, type: "date" },
  { name: "date_to", required: true, type: "date" },
  { name: "adults", required: true, type: "number" },
  { name: "childs", required: true, type: "number" },
  { name: "destination_ids", required: true },
];

const forms: Record<string, Field[]> = {
  "Create query": [...tripFields],
  "Edit details": [...tripFields],
  "Change status": [
    {
      name: "status",
      required: true,
      choices: ["pending", "draft", "confirmed", "ongoing", "completed", "cancelled"],
    },
  ],
  "Update price": [
    { name: "sub_total", required: true, type: "number" },
    { name: "currency", choices: ["INR", "USD", "EUR", "GBP", "AED"] },
  ],
  "Add discount": [{ name: "discount", required: true, type: "number" }],
  "Add tax": [{ name: "tax_amount", required: true, type: "number" }],
  "Update itinerary price": [
    { name: "base_price", required: true, type: "number" },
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
  const [confirmStatus, setConfirmStatus] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);

  const [action, setAction] = useState(""),
    [options, setOptions] = useState<Record<string, Row[]>>({}),
    [initial, setInitial] = useState<Row>({}),
    [preparing, setPreparing] = useState(false);
  const [clientSearch, setClientSearch] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientMatches, setClientMatches] = useState<Row[]>([]);
  const [selectedClient, setSelectedClient] = useState<Row | null>(null);
  const [searchingClients, setSearchingClients] = useState(false);
  const [clientSearchError, setClientSearchError] = useState("");
  const [clientFormError, setClientFormError] = useState("");
  const [creatingQuery, setCreatingQuery] = useState(false);
  const [related, setRelated] = useState<Row>({}),
    [detailError, setDetailError] = useState("");
  useEffect(() => {
    if (
      action !== "Create query" ||
      selectedClient ||
      clientSearch.trim().length < 2
    ) {
      setClientMatches([]);
      setSearchingClients(false);
      return;
    }

    let ignoreResult = false;
    setSearchingClients(true);
    const timer = setTimeout(async () => {
      setClientSearchError("");
      try {
        const result = await api.get("/client/all/search", {
          params: { search: clientSearch.trim() },
        });
        if (!ignoreResult) {
          setClientMatches(
            (result.data.data || []).filter(
              (client: Row) => client.status === "active",
            ),
          );
        }
      } catch (err) {
        if (!ignoreResult) {
          setClientMatches([]);
          setClientSearchError(message(err));
        }
      } finally {
        if (!ignoreResult) setSearchingClients(false);
      }
    }, 300);

    return () => {
      ignoreResult = true;
      clearTimeout(timer);
    };
  }, [action, clientSearch, selectedClient]);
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
    if (mode === "Create query") {
      setClientSearch("");
      setClientEmail("");
      setClientPhone("");
      setClientMatches([]);
      setSelectedClient(null);
      setClientSearchError("");
      setClientFormError("");
    }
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
      if (
        !selectedClient &&
        (clientSearch.trim().length < 2 || searchingClients || clientMatches.length > 0)
      ) {
        setClientFormError("Choose a matching client or wait for the search to finish.");
        return;
      }
      setCreatingQuery(true);
      try {
        let clientId = selectedClient?.id;
        if (!clientId) {
          const clientResult = await api.post("/client/create", {
            client_type: "individual",
            name: clientSearch.trim(),
            email: clientEmail.trim() || null,
            phone: clientPhone.trim() || null,
          });
          clientId = clientResult.data.data.id;
        }
        const result = await api.post("/quary/create", {
          ...body,
          client: clientId,
        });
        setAction("");
        router.push(`/queries/${result.data.data.id}`);
      } catch (err) {
        setCreatingQuery(false);
        throw err;
      }
      return;
    }
    if (action === "Edit details")
      await api.patch(`/quary/update/${initial.id}`, body);
    if (action === "Change status")
      await api.patch(`/quary/update/status/${initial.id}`, body);
    if (["Update price", "Add discount", "Add tax"].includes(action)) {
      await api.patch(`/quary/update/price/${initial.id}`, {
        sub_total: initial.sub_total,
        discount: initial.discount ?? 0,
        tax_amount: initial.tax_amount ?? 0,
        currency: initial.currency || "INR",
        ...body,
      });
    }
    if (action === "Update itinerary price")
      await api.patch(`/itinerary/update/price/${initial.id}`, body);
    if (action === "Assign representative")
      await api.patch(`/quary/assign/${initial.id}`, body);
    if (action === "Assign itinerary")
      await api.patch(`/quary/assign/itinerary/${initial.id}`, body);
    setAction("");
    closeDetails();
    toast("Changes saved");
    reload((n) => n + 1);
  }
  async function save_status_change() {
    if (!selected || !confirmStatus || savingStatus) return;
    setSavingStatus(true);
    try {
      await api.patch(`/quary/update/status/${selected.id}`, {
        status: confirmStatus,
      });
      toast("Query status updated");
      setConfirmStatus("");
      closeDetails();
      reload((n) => n + 1);
    } catch (err) {
      setDetailError(message(err));
    } finally {
      setSavingStatus(false);
    }
  }
  const record_id = useSearchParams().get("id");
  const selected = read ? rows.find((row) => row.id === record_id) : undefined;
  const opensPlanner = Boolean(
    selected &&
      !selected.deleted_at &&
      selected.status === "draft",
  );
  const selectedItinerary =
    related.itinerary ||
    related.query?.itinerary ||
    selected?.itinerary ||
    (selected?.itinerary_id
      ? {
          id: selected.itinerary_id,
          name:
            selected.itinerary_name ||
            selected.itinerary_slug ||
            "Assigned itinerary",
          cover_image_link: selected.itinerary_cover_image_link,
          base_price: selected.itinerary_base_price,
          currency: selected.itinerary_currency || selected.currency,
        }
      : undefined);
  const createdUser = related.query?.creator || related.query?.created_by || {};
  const representative = selected?.assigned_user_name
    ? {
        name: selected.assigned_user_name,
        image:
          selected.assigned_user_image ||
          selected.assigned_user_avatar ||
          selected.assigned_user_profile_image,
        designation: selected.assigned_user_designation,
        phone: selected.assigned_user_phone,
      }
    : {
        name:
          selected?.creator_user_name ||
          selected?.creator_name ||
          selected?.created_user_name ||
          selected?.user_name ||
          createdUser.name,
        image:
          selected?.creator_image ||
          selected?.creator_image_link ||
          selected?.creator_avatar ||
          createdUser.image_link ||
          createdUser.avatar,
        designation:
          selected?.creator_user_designation ||
          selected?.creator_designation ||
          createdUser.designation,
        phone:
          selected?.creator_user_phone ||
          selected?.creator_phone ||
          createdUser.phone,
      };
  function open(row: Row) {
    if (!row.deleted_at && row.status === "draft") {
      router.push(`/queries/${row.id}`);
      return;
    }
    window.history.pushState(null, "", `?id=${row.id}`);
  }
  function closeDetails() {
    window.history.replaceState(null, "", window.location.pathname);
  }

  useEffect(() => {
    if (opensPlanner && selected) {
      router.replace(`/queries/${selected.id}`);
      return;
    }
    if (!selected) return;
    let active = true;
    setRelated({});
    setDetailError("");
    const query = selected;
    const id = query.id;
    async function load_details() {
      try {
        const result: Row = {};
        if (!query.deleted_at)
          result.query = (await api.get(`/quary/me/${id}`)).data.data;
        const itineraryId =
          result.query?.itinerary_id ||
          query.itinerary_id ||
          result.query?.itinerary?.id;
        if (itineraryId && can(auth, "itineraries", "read")) {
          try {
            const itineraryDetails = (
              await api.get(`/itinerary/me/${itineraryId}`)
            ).data.data;
            result.itinerary = {
              ...itineraryDetails.itinerary,
              destinations: itineraryDetails.destinations || [],
              policies: itineraryDetails.policies || [],
              terms: itineraryDetails.terms || [],
              days: itineraryDetails.days || [],
            };
          } catch {
            // Keep showing the itinerary summary returned with the query.
          }
        }
        if (!query.itinerary_id && can(auth, "itineraries", "read")) {
          try {
            const itineraries = (await api.get("/itinerary/all")).data.data;
            const destinationIds = (query.destinations || []).map(
              (d: Row) => d.destination_id || d.id,
            );
            result.recommendedItineraries = itineraries
              .map((item: Row) => ({
                ...item,
                matches: (item.destinations || []).filter((d: Row) =>
                  destinationIds.includes(d.destination_id || d.id),
                ).length,
              }))
              .filter((item: Row) => item.matches > 0)
              .sort((a: Row, b: Row) => b.matches - a.matches)
              .slice(0, 5);
          } catch {
            result.recommendedItineraries = [];
          }
        }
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
  }, [selected, auth, opensPlanner, router]);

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
              className="btn btn-primary"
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
      {selected && !opensPlanner && (
        <Popup drawer title={selected.quary_no} close={() => closeDetails()}>
          <div className="grid min-w-0 gap-5">
            {selected.deleted_at && (
              <p className="text-sm text-danger">
                This query is no longer available. Its history is read-only.
              </p>
            )}
            <section className="grid w-full gap-3 border-2 border-strong bg-panel p-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="mb-1 text-xs text-muted">Current status</p>
                  <StatusBadge status={selected.status} />
                </div>
              </div>
              {update && !selected.deleted_at && (
                <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                  {["pending", "confirmed", "ongoing", "completed", "cancelled"]
                    .filter((status) => status !== selected.status)
                    .map((status) => (
                      <button
                        key={status}
                        type="button"
                        className="btn border-line bg-soft shadow-none hover:bg-hover"
                        onClick={() => setConfirmStatus(status)}
                      >
                        {status}
                      </button>
                    ))}
                </div>
              )}
            </section>
            <section className="grid w-full grid-cols-1 gap-2 sm:grid-cols-3">
              <SummaryCard
                icon={UserRound}
                label="Client type"
                value={
                  selected.client_type ||
                  related.query?.client?.client_type ||
                  "—"
                }
              />
              <SummaryCard
                icon={UserRound}
                label="Client name"
                value={
                  selected.client_name || related.query?.client?.name || "—"
                }
              />
              <SummaryCard
                icon={Phone}
                label="Number"
                value={
                  selected.client_phone ||
                  selected.phone ||
                  related.query?.client?.phone ||
                  "—"
                }
              />
            </section>
            <section className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
              <SummaryCard
                icon={CalendarDays}
                label="Departure"
                value={formatTripDate(selected.date_from)}
              />
              <SummaryCard
                icon={CalendarDays}
                label="Return"
                value={formatTripDate(selected.date_to)}
              />
            </section>
            <section className="grid w-full grid-cols-1 gap-2 sm:grid-cols-3">
              <SummaryCard
                icon={UsersRound}
                label="Adults"
                value={selected.adults ?? "—"}
              />
              <SummaryCard
                icon={UsersRound}
                label="Children"
                value={selected.childs ?? "—"}
              />
              <SummaryCard
                icon={UsersRound}
                label="Total pax"
                value={
                  selected.total_passengers ??
                  Number(selected.adults || 0) + Number(selected.childs || 0)
                }
              />
            </section>
            <section className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
              <SummaryCard
                icon={Sun}
                label="Total days"
                value={selected.total_days ?? "—"}
              />
              <SummaryCard
                icon={Moon}
                label="Total nights"
                value={
                  selected.total_nights ??
                  (selected.total_days ? selected.total_days - 1 : "—")
                }
              />
            </section>
            <section className="flex w-full flex-wrap items-center justify-between gap-3 border-2 border-strong bg-panel p-3 shadow-sm">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center border-2 border-strong bg-soft text-primary-hover">
                  <WalletCards size={19} />
                </span>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                    Query price
                  </p>
                  <p className="text-lg font-bold text-ink">
                    {money(
                      selected.final_amount ?? selected.sub_total,
                      selected.currency,
                    )}
                  </p>
                </div>
              </div>
              {update && !selected.deleted_at && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="btn border-line shadow-none hover:bg-hover"
                    disabled={preparing}
                    onClick={() => edit("Add discount", selected)}
                  >
                    <Plus size={15} />
                    Add discount
                  </button>
                  <button
                    type="button"
                    className="btn border-line shadow-none hover:bg-hover"
                    disabled={preparing}
                    onClick={() => edit("Add tax", selected)}
                  >
                    <Plus size={15} />
                    Add tax
                  </button>
                  <button
                    type="button"
                    className="btn border-line shadow-none hover:bg-hover"
                    disabled={preparing}
                    onClick={() => edit("Update price", selected)}
                  >
                    Update price
                  </button>
                </div>
              )}
            </section>
            <ErrorMessage text={detailError} />
            <section className="grid min-w-0 gap-3">
              <h3 className="font-semibold">Itinerary details</h3>
              {selectedItinerary ? (
                <div className="grid gap-3">
                  <div className="grid min-h-40 grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-3 border-2 border-strong bg-panel p-2 shadow-sm">
                    <img
                      className="h-36 w-full self-center object-cover bg-soft"
                      src={selectedItinerary.cover_image_link || "/summit.jpg"}
                      alt="Itinerary cover"
                    />
                    <div className="self-center">
                      <p className="text-xs text-muted">Itinerary name</p>
                      <strong>
                        {selectedItinerary.name || selectedItinerary.slug}
                      </strong>
                      <p className="mt-2 text-sm text-muted">
                        Base price ·{" "}
                        {money(
                          selectedItinerary.base_price,
                          selectedItinerary.currency,
                        )}
                      </p>
                      {can(auth, "itineraries", "update") &&
                        selectedItinerary.user_id === auth.user.id &&
                        !selected.deleted_at && (
                          <button
                            type="button"
                            className="btn border-line shadow-none hover:bg-hover mt-2"
                            disabled={preparing}
                            onClick={() =>
                              edit("Update itinerary price", selectedItinerary)
                            }
                          >
                            Update price
                          </button>
                        )}
                    </div>
                  </div>
                  {!!selectedItinerary.images_link?.length && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {selectedItinerary.images_link.map((url: string) => (
                        <a
                          key={url}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="block shrink-0 border-2 border-strong shadow-sm"
                        >
                          <img
                            className="h-20 w-28 object-cover"
                            src={url}
                            alt="Itinerary gallery"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {["inclusions", "exclusions"].map((key) => {
                      const items = selectedItinerary[key] || [];
                      return (
                        <details
                          key={key}
                          className="border-2 border-strong bg-panel shadow-sm"
                        >
                          <summary className="cursor-pointer px-3 py-2 font-semibold capitalize hover:bg-hover">
                            {key} · {items.length}
                          </summary>
                          <ul className="list-disc border-t border-line px-8 py-3 text-sm text-muted">
                            {items.length ? (
                              items.map((item: string) => (
                                <li key={item}>{item}</li>
                              ))
                            ) : (
                              <li>None listed</li>
                            )}
                          </ul>
                        </details>
                      );
                    })}
                  </div>
                  {["terms", "policies"].map((key) => {
                    const items = selectedItinerary[key] || [];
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
                              <article
                                key={item.id}
                                className="border border-line p-3"
                              >
                                <strong>{item.title}</strong>
                                <p className="mt-1 whitespace-pre-line text-sm text-muted">
                                  {item.description ||
                                    "No description provided."}
                                </p>
                              </article>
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
                      Day-by-day itinerary ·{" "}
                      {selectedItinerary.days?.length || 0}
                    </summary>
                    <div className="grid gap-2 border-t border-line p-3">
                      {selectedItinerary.days?.length ? (
                        selectedItinerary.days.map((day: Row) => (
                          <article
                            key={day.id}
                            className="border-l-2 border-primary pl-3"
                          >
                            <strong>
                              Day {day.day_number} ·{" "}
                              {day.title || "Untitled day"}
                            </strong>
                            <p className="text-sm text-muted">
                              {[day.starting_point, day.ending_point]
                                .filter(Boolean)
                                .join(" → ")}{" "}
                              {day.distance_km != null &&
                                `${day.distance_km} km`}{" "}
                              {day.travel_duration}
                            </p>
                            <p className="mt-1 whitespace-pre-line text-sm">
                              {day.description}
                            </p>
                          </article>
                        ))
                      ) : (
                        <p className="text-sm text-muted">No days scheduled.</p>
                      )}
                    </div>
                  </details>
                </div>
              ) : related.recommendedItineraries?.length ? (
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {related.recommendedItineraries.map((item: Row) => (
                    <button
                      key={item.id}
                      type="button"
                      className="w-56 shrink-0 border-2 border-strong bg-panel p-2 text-left shadow-sm hover:bg-hover"
                      onClick={() =>
                        edit("Assign itinerary", {
                          ...selected,
                          itinerary_id: item.id,
                        })
                      }
                    >
                      <img
                        className="h-28 w-full object-cover bg-soft"
                        src={item.cover_image_link || "/summit.jpg"}
                        alt=""
                      />
                      <strong className="mt-2 block">
                        {item.name || item.slug}
                      </strong>
                      <span className="text-xs text-muted">
                        {money(item.base_price, item.currency)} · {item.matches}{" "}
                        destination match(es)
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid min-h-40 place-items-center border-2 border-strong bg-panel p-3 shadow-sm">
                  <Link
                    className="btn btn-primary"
                    href={`/queries/${selected.id}`}
                  >
                    Import itinerary
                  </Link>
                </div>
              )}
            </section>
            <section className="grid min-w-0 gap-2">
              <h3 className="font-semibold">Destinations</h3>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {(selected.destinations || []).map((destination: Row) => {
                  const image =
                    destination.cover_image_link ||
                    destination.images_link?.[0];
                  return (
                    <article
                      key={destination.id}
                      className="w-36 shrink-0 overflow-hidden border border-line"
                    >
                      <img
                        className="h-24 w-full object-cover bg-soft"
                        src={image || "/summit.jpg"}
                        alt=""
                      />
                      <p className="p-2 text-sm font-medium">
                        {destination.title || destination.name}
                      </p>
                    </article>
                  );
                })}
              </div>
            </section>
            <Bookings
              key={selected.id}
              id={selected.id}
              destinations={selected.destinations || []}
              canBookHotel={
                !selected.deleted_at && allowed(auth, "accommodations")
              }
              canBookTransport={
                !selected.deleted_at && allowed(auth, "transports")
              }
            />
            <section className="grid gap-2">
              <h3 className="font-semibold">Payment details</h3>
              {canPay(auth) && !selected.deleted_at && (
                <button
                  type="button"
                  className="btn btn-primary justify-self-start"
                  onClick={() => setPay(true)}
                >
                  Record payment
                </button>
              )}
              {related.payments?.length ? (
                <div className="grid gap-2">
                  {related.payments.map((payment: Row, index: number) => {
                    const invoice =
                      related.invoices?.find(
                        (item: Row) =>
                          item.payment_no === payment.payment_no ||
                          item.payment_id === payment.id,
                      ) || related.invoices?.[index];
                    return (
                      <article
                        key={payment.id}
                        className="grid gap-2 border-2 border-strong bg-panel p-3 shadow-sm sm:grid-cols-4 sm:items-center"
                      >
                        <div>
                          <span className="text-xs text-muted">
                            Payment reference
                          </span>
                          <p className="font-semibold">
                            {payment.payment_no || "—"}
                          </p>
                        </div>
                        <div>
                          <span className="text-xs text-muted">Type</span>
                          <p>{payment.type || "—"}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted">Amount</span>
                          <p>
                            {money(
                              payment.amount,
                              payment.currency || selected.currency,
                            )}
                          </p>
                        </div>
                        <div>
                          <span className="text-xs text-muted">Status</span>
                          <div className="flex items-center justify-between gap-2">
                            <StatusBadge status={payment.status} />
                            {invoice && (
                              <button
                                type="button"
                                className="btn btn-icon"
                                aria-label="Download invoice PDF"
                                title="Download invoice PDF"
                                onClick={() => {
                                  void downloadInvoicePdf(invoice).catch(
                                    (error) => toast(message(error)),
                                  );
                                }}
                              >
                                <Download size={15} />
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted">No payments recorded.</p>
              )}
            </section>
            <section className="grid gap-2">
              <h3 className="font-semibold">Represented by / managed by</h3>
              <div className="flex items-center gap-3">
                {representative.image ? (
                  <img
                    className="size-10 rounded-full object-cover"
                    src={representative.image}
                    alt=""
                  />
                ) : (
                  <span className="grid size-10 shrink-0 place-items-center border-2 border-strong bg-soft font-bold">
                    {representative.name?.slice(0, 1).toUpperCase() || "?"}
                  </span>
                )}
                <div>
                  <p className="font-medium">
                    {representative.name || "No representative assigned"}
                  </p>
                  <p className="text-xs text-muted">
                    {representative.designation || "Team member"} ·{" "}
                    {representative.phone || "No phone listed"}
                  </p>
                </div>
              </div>
              {update && !selected.deleted_at && (
                <button
                  type="button"
                  className="btn border-line shadow-none hover:bg-hover justify-self-start"
                  disabled={preparing}
                  onClick={() => edit("Assign representative", selected)}
                >
                  {selected.assigned_user_name
                    ? "Update or assign to different user"
                    : "Assign representative"}
                </button>
              )}
            </section>
            <section className="grid gap-2 border-t border-line pt-4">
              <p className="text-xs text-muted">
                Created at · {display(selected.created_at)}
              </p>
              {!selected.deleted_at && (
                <div className="flex flex-wrap gap-2">
                  {update && (
                    <button
                      type="button"
                      className="btn bg-panel hover:bg-hover"
                      disabled={preparing}
                      onClick={() => edit("Edit details", selected)}
                    >
                      Edit details
                    </button>
                  )}
                  {update && selected.status !== "cancelled" && (
                    <button
                      type="button"
                      className="btn bg-panel hover:bg-hover"
                      disabled={preparing}
                      onClick={() => setConfirmStatus("cancelled")}
                    >
                      Make inactive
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
            </section>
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
      {confirmStatus && selected && (
        <Popup
          title="Confirm status change"
          close={() => {
            if (!savingStatus) setConfirmStatus("");
          }}
        >
          <div className="grid gap-4">
            <p>
              Change status from{" "}
              <strong className="capitalize">{selected.status}</strong> to{" "}
              <strong className="capitalize">{confirmStatus}</strong>?
            </p>
            <ErrorMessage text={detailError} />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="btn border-line shadow-none hover:bg-hover"
                disabled={savingStatus}
                onClick={() => setConfirmStatus("")}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={savingStatus}
                onClick={save_status_change}
              >
                {savingStatus ? "Saving…" : "Confirm status"}
              </button>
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
            {action === "Create query" && creatingQuery && (
              <div className="col-span-full grid gap-2">
                <ProgressBar label="Creating query and opening planner" />
                <p className="text-xs text-muted">
                  Creating query and opening its planner…
                </p>
              </div>
            )}
            {action === "Create query" && (
              <div className="relative col-span-full grid gap-2">
                <Input
                  label="Client name"
                  value={clientSearch}
                  required
                  autoComplete="off"
                  onChange={(event) => {
                    setClientSearch(event.target.value);
                    setSelectedClient(null);
                    setClientEmail("");
                    setClientPhone("");
                    setClientFormError("");
                  }}
                />
                {searchingClients && (
                  <p className="text-xs text-muted">Searching clients…</p>
                )}
                {!searchingClients && clientMatches.length > 0 && (
                  <div className="grid max-h-48 overflow-y-auto border border-line bg-panel">
                    {clientMatches.map((client) => (
                      <button
                        key={client.id}
                        type="button"
                        className="border-b border-line px-3 py-2 text-left text-sm hover:bg-hover"
                        onClick={() => {
                          setSelectedClient(client);
                          setClientSearch(client.name);
                          setClientMatches([]);
                          setClientFormError("");
                        }}
                      >
                        <span className="block font-medium">{client.name}</span>
                        {(client.email || client.company_name) && (
                          <span className="block text-xs text-muted">
                            {[client.company_name, client.email]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
                {!searchingClients &&
                  !selectedClient &&
                  clientSearch.trim().length >= 2 &&
                  clientMatches.length === 0 && (
                    <>
                      {clientSearchError && (
                        <p className="text-xs text-danger">{clientSearchError}</p>
                      )}
                      <Input
                        label="Client email"
                        type="email"
                        value={clientEmail}
                        onChange={(event) => {
                          setClientEmail(event.target.value);
                          setClientFormError("");
                        }}
                      />
                      <Input
                        label="Client phone"
                        type="tel"
                        value={clientPhone}
                        onChange={(event) => {
                          setClientPhone(event.target.value);
                          setClientFormError("");
                        }}
                      />
                    </>
                  )}
                {selectedClient && (
                  <p className="text-xs text-muted">
                    Selected {selectedClient.name}
                    {selectedClient.email ? ` · ${selectedClient.email}` : ""}
                  </p>
                )}
                {clientFormError && (
                  <p className="text-xs text-danger">{clientFormError}</p>
                )}
              </div>
            )}
            {action === "Edit details" && initial.client_name && (
              <p className="col-span-full text-sm font-medium">
                {initial.client_name}
              </p>
            )}
            {["Update price", "Add discount", "Add tax"].includes(action) && (
              <p className="text-muted col-span-full">
                {initial.itinerary_id
                  ? "The query uses the assigned itinerary base price. Existing discount and tax values are kept when you change one amount."
                  : "Existing discount and tax values are kept when you change one amount."}
              </p>
            )}
          </RecordForm>
        </Popup>
      )}
    </div>
  );
}
