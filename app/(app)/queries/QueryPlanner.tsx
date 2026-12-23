"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  Download,
  MapPinned,
  Plus,
  RefreshCw,
  Users,
} from "lucide-react";
import { api, message } from "@/api/base_url";
import Button from "@/components/Button";
import ErrorMessage from "@/components/Error";
import RecordForm from "@/components/RecordForm";
import { itineraryFields } from "../itineraries/fields";
import Popup from "@/components/Popup";
import Skeleton from "@/components/Skeleton";
import StatusBadge from "@/components/StatusBadge";
import { can } from "@/constraints/permissions";
import type { Row } from "@/constraints/records";
import { useAppSelector } from "@/redux/hooks";
import { toast } from "@/redux/provider";
import Recommendations from "./Recommendations";

type Plan = {
  query: Row;
  days: Row[];
  destinations: Row[];
  hotels: Row[];
  vehicles: Row[];
  bookings: Row[];
  itineraries: Row[];
};

function displayDate(start: string, offset = 0) {
  const date = new Date(`${start}T12:00:00`);
  date.setDate(date.getDate() + offset);
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
function bookingStatus(bookings: Row[], kind: string) {
  const entries = bookings.filter((row) => row.kind === kind);
  if (!entries.length) return "Not booked";
  if (entries.length === 1) return entries[0].status;
  return entries.map((row) => `${row.count} ${row.status}`).join(" · ");
}

export default function QueryPlanner() {
  const { id } = useParams<{ id: string }>();
  const auth = useAppSelector((s) => s.auth!);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState("");
  const [refresh, reload] = useState(0);
  const [creating, setCreating] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const selecting = creating || choosing;
  const [importing, setImporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingId, setPendingId] = useState("");
  const [options, setOptions] = useState<Record<string, Row[]>>({});
  const [hotelIds, setHotelIds] = useState<string[]>([]);
  const [vehicle, setVehicle] = useState("");
  const [limit, setLimit] = useState(30);
  const [tab, setTab] = useState("Itinerary");
  useEffect(() => {
    const controller = new AbortController();
    if (refresh) setPlan(null);
    setError("");
    api
      .get(`/quary/planner/${id}`, { signal: controller.signal })
      .then((result) => setPlan(result.data.data))
      .catch((e) => {
        if (!controller.signal.aborted) setError(message(e));
      });
    return () => controller.abort();
  }, [id, refresh]);
  if (!plan)
    return error ? (
      <div className="grid gap-4 p-7">
        <ErrorMessage text={error} />
        <Link href="/queries">Return to queries</Link>
        <Button onClick={() => reload((n) => n + 1)}>Retry</Button>
      </div>
    ) : (
      <div className="p-7">
        <Skeleton />
      </div>
    );

  const { query, bookings, hotels, vehicles, destinations, itineraries } = plan;
  const editable = query.status === "pending" && can(auth, "quaries", "update");
  const canCreate =
    editable &&
    can(auth, "itineraries", "create") &&
    (auth.user.branch_id || null) === (query.branch_id || null);
  const route = destinations.map((d) => d.title).join(" → ");
  const statuses = [
    ["Query", query.status],
    ["Payment", query.payment_status || "Unpaid"],
    ["Hotel booking", bookingStatus(bookings, "hotel")],
    ["Transport booking", bookingStatus(bookings, "transport")],
  ];
  const linkedHotels = hotels
    .filter((h) => h.checkin_order)
    .sort((a, b) => a.checkin_order - b.checkin_order)
    .map((h) => h.id);
  const savedDays = plan.days;
  const count = creating
    ? query.total_days
    : Math.max(query.total_days, ...savedDays.map((day) => day.day_number));
  const daysByNumber = new Map(savedDays.map((day) => [day.day_number, day]));
  const firstDay = !creating && daysByNumber.has(0) ? 0 : 1;

  async function startNew() {
    setBusy(true);
    try {
      const result = await api.get("/itinerary/form-options");
      setOptions(result.data.data);
    } catch (e) {
      setError(message(e));
      return;
    } finally {
      setBusy(false);
    }
    setCreating(true);
    setError("");
    setVehicle(query.transport_id || "");
    setHotelIds(linkedHotels);
    setLimit(30);
  }
  async function attach(itineraryId: string) {
    setBusy(true);
    setError("");
    try {
      await api.patch(`/quary/assign/itinerary/${id}`, {
        itinerary_id: itineraryId,
        ...(selecting
          ? { hotel_ids: hotelIds, transport: vehicle || null }
          : {}),
      });
      setImporting(false);
      setChoosing(false);
      setCreating(false);
      setPendingId("");
      setTab("Itinerary");
      setPlan(null);
      reload((n) => n + 1);
      toast(choosing ? "Query selections saved" : "Itinerary linked");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function save(body: Row) {
    setBusy(true);
    setError("");
    try {
      const result = await api.post("/itinerary/create", {
        ...body,
        destination_ids: destinations.map((d) => d.id),
      });
      // Retry only the link step if the itinerary has already been saved.
      const newId = result.data.data.id;
      setPendingId(newId);
      await attach(newId);
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }

  return (
    <div className="flex h-[calc(100dvh-72px)] min-w-0 flex-col overflow-hidden bg-canvas">
      <div className="shrink-0 border-b border-line bg-panel px-4 py-3 lg:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/queries"
            aria-label="Back to queries"
            className="border border-line p-2 hover:bg-soft"
          >
            <ArrowLeft size={16} />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-semibold">
              {query.client_name} · {route}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
              <span className="break-all">{query.quary_no}</span>
              <span className="flex items-center gap-1">
                <CalendarDays size={13} />
                {displayDate(query.date_from)} – {displayDate(query.date_to)}
              </span>
              <span className="flex items-center gap-1">
                <Users size={13} />
                {query.adults} adults · {query.childs} children
              </span>
            </div>
          </div>
          {!selecting && (
            <Button
              variant="outline"
              aria-label="Refresh query"
              onClick={() => reload((n) => n + 1)}
            >
              <RefreshCw size={15} />
            </Button>
          )}
          {can(auth, "quaries", "read") && (
            <Link
              className="hidden text-sm font-semibold text-primary-hover sm:block"
              href={`/queries?id=${id}`}
            >
              Query details
            </Link>
          )}
        </div>
        <div className="mt-3 flex gap-5 overflow-x-auto whitespace-nowrap">
          {statuses.map(([label, status]) => (
            <div
              key={label}
              className="flex items-center gap-2 text-xs text-muted"
            >
              {label}
              <StatusBadge status={status} />
            </div>
          ))}
        </div>
      </div>
      <nav
        aria-label="Planner panels"
        className="flex gap-1 border-b border-line bg-panel p-2 lg:hidden"
      >
        {["Itinerary", "Hotels", "Transport"].map((t) => (
          <Button
            key={t}
            variant={tab === t ? "primary" : "ghost"}
            onClick={() => setTab(t)}
          >
            {t}
          </Button>
        ))}
      </nav>
      <div className="grid min-h-0 flex-1 gap-px bg-line lg:grid-cols-2">
        <section
          className={`${tab === "Itinerary" ? "flex" : "hidden"} min-h-0 min-w-0 flex-col bg-canvas lg:flex`}
        >
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-panel px-5 py-4">
            <h2 className="text-sm font-semibold">Day-by-day itinerary</h2>
            <span className="text-xs text-muted">
              {query.total_days} days · {query.total_days - 1} nights
            </span>
          </header>
          {error && !importing && <ErrorMessage text={error} />}
          {!selecting && editable && (
            <div className="flex flex-wrap justify-center gap-2 px-3 pt-5">
              <Button
                variant="outline"
                onClick={() => {
                  setError("");
                  setImporting(true);
                }}
              >
                <Download size={15} />
                Import itinerary
              </Button>
              {query.itinerary_id && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setChoosing(true);
                    setHotelIds(linkedHotels);
                    setVehicle(query.transport_id || "");
                    setError("");
                  }}
                >
                  Choose hotels & transport
                </Button>
              )}
              {canCreate && (
                <Button disabled={busy} onClick={startNew}>
                  <Plus size={16} />
                  Create new itinerary
                </Button>
              )}
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            {creating ? (
              <fieldset
                disabled={busy || !!pendingId}
                className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]"
              >
                <div className="col-span-full">
                  <RecordForm
                    externalFormId="planner-itinerary"
                    fields={itineraryFields(true)}
                    options={options}
                    initial={{
                      name: route.slice(0, 200),
                      currency: (query.currency || "INR").toUpperCase(),
                      base_price: 0,
                      tripStart: query.date_from,
                    }}
                    imagePurpose="itineraries"
                    save={save}
                    cancel={() => setCreating(false)}
                  />
                </div>
                <p className="col-span-full text-xs text-muted">
                  Add hotels in check-in order and select one vehicle from the
                  recommendations. Selections do not book rooms or vehicles.
                </p>
              </fieldset>
            ) : (
              <div className="mb-5 flex items-center gap-3 border border-line bg-panel p-4">
                <MapPinned className="text-primary-hover" size={21} />
                <div>
                  <h3 className="font-semibold">
                    {query.itinerary_name || "No itinerary linked"}
                  </h3>
                  <p className="text-xs text-muted">{route}</p>
                </div>
              </div>
            )}
            {!creating && (
              <ol className="ml-3 border-l border-line pl-5">
                {Array.from(
                  { length: Math.min(count - firstDay + 1, limit) },
                  (_, offset) => {
                    const n = offset + firstDay;
                    const day = daysByNumber.get(n);
                    return (
                      <li key={n} className="relative pb-5">
                        <span className="absolute top-1 -left-[26px] size-3 border-2 border-primary bg-panel" />
                        <div className="mb-2 flex items-center gap-3 text-xs">
                          <strong className="text-primary-hover">
                            Day {n}
                          </strong>
                          <span className="text-muted">
                            {displayDate(query.date_from, offset)}
                          </span>
                        </div>
                        <div className="grid gap-2 border border-line bg-panel p-4 text-sm">
                          {day ? (
                            <>
                              <strong>{day.title || "Day plan"}</strong>
                              {(day.starting_point || day.ending_point) && (
                                <p>
                                  {[day.starting_point, day.ending_point]
                                    .filter(Boolean)
                                    .join(" → ")}
                                </p>
                              )}
                              <p className="whitespace-pre-line break-words text-muted">
                                {day.description}
                              </p>
                              {day.distance_km != null && (
                                <p>{day.distance_km} km</p>
                              )}
                              {day.travel_duration && (
                                <p>{day.travel_duration}</p>
                              )}
                            </>
                          ) : (
                            <p className="text-muted">No activities planned</p>
                          )}
                        </div>
                      </li>
                    );
                  },
                )}
              </ol>
            )}
            {!creating && count - firstDay + 1 > limit && (
              <Button variant="outline" onClick={() => setLimit(limit + 30)}>
                Show more days
              </Button>
            )}
          </div>
          {selecting && (
            <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-panel p-3">
              <span className="mr-auto text-xs text-muted">
                {pendingId
                  ? "Itinerary saved. Link it to this query."
                  : `${hotelIds.length} hotels · ${vehicle ? 1 : 0} vehicle`}
              </span>
              <Button
                disabled={busy}
                variant="outline"
                onClick={() => {
                  setCreating(false);
                  setChoosing(false);
                  setPendingId("");
                  setError("");
                }}
              >
                Cancel
              </Button>
              <Button
                loading={busy}
                form={pendingId || choosing ? undefined : "planner-itinerary"}
                type={pendingId || choosing ? "button" : "submit"}
                onClick={
                  choosing
                    ? () => attach(query.itinerary_id)
                    : pendingId
                      ? () => attach(pendingId)
                      : undefined
                }
              >
                {choosing
                  ? "Save selections"
                  : pendingId
                    ? "Retry link"
                    : "Save itinerary"}
              </Button>
            </footer>
          )}
        </section>
        <div
          className={`${tab === "Itinerary" ? "hidden" : "grid"} min-h-0 min-w-0 grid-rows-1 gap-px lg:grid lg:grid-rows-2`}
        >
          <div
            className={`${tab === "Hotels" ? "grid" : "hidden"} min-h-0 grid-rows-1 lg:grid`}
          >
            <Recommendations
              kind="hotel"
              items={hotels}
              query={query}
              destinations={destinations}
              selected={selecting ? hotelIds : linkedHotels}
              choose={
                selecting && !busy && !pendingId
                  ? (id) =>
                      setHotelIds((current) =>
                        current.includes(id)
                          ? current.filter((h) => h !== id)
                          : [...current, id],
                      )
                  : undefined
              }
            />
          </div>
          <div
            className={`${tab === "Transport" ? "grid" : "hidden"} min-h-0 grid-rows-1 lg:grid`}
          >
            <Recommendations
              kind="transport"
              items={vehicles}
              query={query}
              destinations={destinations}
              selected={selecting ? [vehicle] : [query.transport_id]}
              choose={
                selecting && !busy && !pendingId
                  ? (id) => setVehicle(vehicle === id ? "" : id)
                  : undefined
              }
            />
          </div>
        </div>
      </div>
      {importing && (
        <Popup
          title="Import itinerary"
          close={() => {
            if (!busy) {
              setImporting(false);
              setError("");
            }
          }}
        >
          <div className="grid gap-3">
            <p className="text-sm text-muted">
              Choose an active itinerary with the same destinations, branch and
              currency. This links the existing itinerary to your query.
            </p>
            <ErrorMessage text={error} />
            {!itineraries.length && (
              <p className="text-sm">No matching itineraries found.</p>
            )}
            {itineraries.map((i) => (
              <Button
                key={i.id}
                variant="outline"
                disabled={busy}
                onClick={() => attach(i.id)}
              >
                {i.name} · {i.total_days || 0} planned days
              </Button>
            ))}
          </div>
        </Popup>
      )}
    </div>
  );
}
