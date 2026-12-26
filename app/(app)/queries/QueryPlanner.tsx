"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  CalendarDays,
  Download,
  MapPinned,
  Plus,
  Users,
} from "lucide-react";
import { api, message } from "@/api/base_url";
import Button from "@/components/Button";
import ErrorMessage from "@/components/Error";
import PaymentForm from "@/components/PaymentForm";
import RecordForm from "@/components/RecordForm";
import { itineraryFields } from "../itineraries/fields";
import Popup from "@/components/Popup";
import Skeleton from "@/components/Skeleton";
import ProgressBar from "@/components/ProgressBar";
import StatusBadge from "@/components/StatusBadge";
import { allowed, can, canPay } from "@/constraints/permissions";
import type { Row } from "@/constraints/records";
import { useAppSelector } from "@/redux/hooks";
import { toast } from "@/redux/provider";
import PlannerBookingForm from "./PlannerBookingForm";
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
  const router = useRouter();
  const auth = useAppSelector((s) => s.auth!);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [itineraryDetails, setItineraryDetails] = useState<Row | null>(null);
  const [bookingItem, setBookingItem] = useState<{
    kind: "hotel" | "transport";
    item: Row;
  } | null>(null);
  const [error, setError] = useState("");
  const [refresh, reload] = useState(0);
  const [creating, setCreating] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const selecting = creating || choosing;
  const [importing, setImporting] = useState(false);
  const [askPayment, setAskPayment] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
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
  useEffect(() => {
    if (!plan?.query.itinerary_id) {
      setItineraryDetails(null);
      return;
    }
    let active = true;
    api
      .get(`/itinerary/me/${plan.query.itinerary_id}`)
      .then((result) => {
        if (!active) return;
        const data = result.data.data;
        // The API keeps package fields inside `itinerary` and its sections beside it.
        setItineraryDetails({
          ...(data.itinerary || {}),
          terms: data.terms || [],
          policies: data.policies || [],
          days: data.days || [],
        });
      })
      .catch(() => {
        if (active) setItineraryDetails(null);
      });
    return () => {
      active = false;
    };
  }, [plan?.query.itinerary_id]);
  if (!plan)
    return error ? (
      <div className="grid gap-4 p-7">
        <ErrorMessage text={error} />
        <Link href="/queries">Return to queries</Link>
        <Button onClick={() => reload((n) => n + 1)}>Retry</Button>
      </div>
    ) : (
      <div className="p-7">
        <div className="mb-4 grid gap-2">
          <ProgressBar label="Loading query planner" />
          <p className="text-xs text-muted">Opening query planner…</p>
        </div>
        <Skeleton />
      </div>
    );

  const { query, bookings, hotels, vehicles, destinations, itineraries } = plan;
  const editable =
    ["pending", "draft"].includes(query.status) &&
    can(auth, "quaries", "update");
  const canDiscard = ["pending", "draft"].includes(query.status);
  const canCreate =
    editable &&
    can(auth, "itineraries", "create") &&
    (auth.user.branch_id || null) === (query.branch_id || null);
  // Tell the user clearly if a query cannot be booked yet.
  let bookingBlockedReason = "";
  if (["cancelled", "completed"].includes(query.status)) {
    bookingBlockedReason = `This query is ${query.status}. Bookings require an open query.`;
  } else if (!query.itinerary_id) {
    bookingBlockedReason = "Assign an itinerary to this query before booking.";
  } else if (Number(query.adults || 0) + Number(query.childs || 0) === 0) {
    bookingBlockedReason =
      "Add at least one traveller to the query before booking.";
  }

  // Tell the user clearly if a transport vehicle is not linked to this query's route.
  const isUnlinkedTransport =
    bookingItem?.kind === "transport" &&
    bookingItem.item.id !== query.transport_id &&
    !(bookingItem.item.destination_ids || []).some((destId: string) =>
      destinations.some((d) => d.id === destId),
    );
  const selectedBookingBlockedReason =
    bookingBlockedReason ||
    (isUnlinkedTransport
      ? "This vehicle is not linked to the query's destinations. Assign it to this query or a matching destination before booking."
      : "");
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
  async function saveDraft() {
    setBusy(true);
    setError("");
    try {
      await api.patch(`/quary/update/status/${id}`, { status: "draft" });
      toast("Query saved as draft");
      reload((n) => n + 1);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function confirmQuery(afterPayment = false) {
    setBusy(true);
    setError("");
    try {
      await api.patch(`/quary/update/status/${id}`, { status: "confirmed" });
      setAskPayment(false);
      setShowPaymentForm(false);
      toast("Query confirmed");
      reload((n) => n + 1);
    } catch (e) {
      setError(message(e));
      if (afterPayment) {
        setShowPaymentForm(false);
        reload((n) => n + 1);
      }
    } finally {
      setBusy(false);
    }
  }
  async function discard() {
    setBusy(true);
    setError("");
    try {
      await api.delete(`/quary/discard/${id}`);
      toast("Query discarded");
      router.push("/queries");
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }

  return (
    <div className="flex h-[calc(100dvh-72px)] min-w-0 flex-col overflow-hidden bg-canvas">
      <div className="shrink-0 border-b border-line bg-panel px-4 py-3 lg:px-6">
        <div className="flex items-center gap-3">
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
          {!selecting &&
            ((editable) ||
              (canDiscard && can(auth, "quaries", "delete"))) && (
            <div className="flex shrink-0 gap-2">
              {canDiscard && can(auth, "quaries", "delete") && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={discard}
                >
                  Discard
                </Button>
              )}
              {editable && (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={saveDraft}
                  >
                    Save as draft
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    loading={busy}
                    disabled={busy}
                    onClick={() => {
                      setError("");
                      setAskPayment(true);
                    }}
                  >
                    Confirm
                  </Button>
                </>
              )}
            </div>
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
      <div className="grid min-h-0 flex-1 gap-px bg-line lg:grid-cols-[3fr_1fr]">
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
          {!selecting && editable && !query.itinerary_id && (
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
            {!creating && itineraryDetails && (
              <div className="mb-5 grid gap-4">
                {itineraryDetails.cover_image_link && (
                  <img
                    src={itineraryDetails.cover_image_link}
                    alt={`${itineraryDetails.name || "Itinerary"} cover`}
                    className="max-h-56 w-full object-cover"
                  />
                )}
                {!!itineraryDetails.images_link?.length && (
                  <section className="grid gap-2">
                    <h3 className="text-sm font-semibold">Gallery</h3>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {itineraryDetails.images_link.map((image: string) => (
                        <img
                          key={image}
                          src={image}
                          alt="Itinerary gallery"
                          className="h-24 w-full object-cover"
                        />
                      ))}
                    </div>
                  </section>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  {["inclusions", "exclusions"].map((key) => (
                    <section key={key} className="border border-line bg-panel p-3">
                      <h3 className="mb-2 text-sm font-semibold capitalize">{key}</h3>
                      {(itineraryDetails[key] || []).length ? (
                        <ul className="list-inside list-disc text-sm text-muted">
                          {itineraryDetails[key].map((item: string) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted">None listed</p>
                      )}
                    </section>
                  ))}
                </div>
                {["terms", "policies"].map((key) => (
                  <section key={key} className="border border-line bg-panel p-3">
                    <h3 className="mb-2 text-sm font-semibold capitalize">{key}</h3>
                    {(itineraryDetails[key] || []).length ? (
                      <ul className="grid gap-2 text-sm text-muted">
                        {itineraryDetails[key].map((item: Row) => (
                          <li key={item.id}>
                            <strong className="text-ink">{item.title || key}</strong>
                            {item.description && <p>{item.description}</p>}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted">None listed</p>
                    )}
                  </section>
                ))}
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
          className={`${tab === "Itinerary" ? "hidden" : "grid"} min-h-0 min-w-0 grid-rows-2 gap-px lg:grid lg:grid-cols-1`}
        >
          <div
            className={`${tab === "Hotels" ? "grid" : "hidden"} min-h-0 grid-rows-1 lg:order-1 lg:grid`}
          >
            <Recommendations
              kind="hotel"
              items={hotels}
              query={query}
              destinations={destinations}
              selected={selecting ? hotelIds : linkedHotels}
              book={
                allowed(auth, "accommodations")
                  ? (item) => setBookingItem({ kind: "hotel", item })
                  : undefined
              }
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
            className={`${tab === "Transport" ? "grid" : "hidden"} min-h-0 grid-rows-1 lg:order-2 lg:grid`}
          >
            <Recommendations
              kind="transport"
              items={vehicles}
              query={query}
              destinations={destinations}
              selected={selecting ? [vehicle] : [query.transport_id]}
              book={
                allowed(auth, "transports")
                  ? (item) => setBookingItem({ kind: "transport", item })
                  : undefined
              }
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
      {askPayment && (
        <Popup
          title="Confirm query"
          close={() => {
            if (!busy) setAskPayment(false);
          }}
        >
          <div className="grid gap-4 text-sm">
            <p className="text-muted">
              Would you like to add a payment record before confirming{" "}
              <strong className="text-ink">{query.quary_no}</strong>?
            </p>
            {!canPay(auth) && (
              <p className="text-xs text-muted">
                You do not have permission to record payments.
              </p>
            )}
            <ErrorMessage text={error} />
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => setAskPayment(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                loading={busy}
                disabled={busy}
                onClick={() => confirmQuery()}
              >
                {canPay(auth) ? "Confirm without payment" : "Confirm query"}
              </Button>
              {canPay(auth) && (
                <Button
                  type="button"
                  variant="primary"
                  disabled={busy}
                  onClick={() => {
                    setAskPayment(false);
                    setShowPaymentForm(true);
                  }}
                >
                  Add payment
                </Button>
              )}
            </div>
          </div>
        </Popup>
      )}
      {showPaymentForm && (
        <PaymentForm
          query={query}
          close={() => setShowPaymentForm(false)}
          success={() => {
            void confirmQuery(true);
          }}
        />
      )}
      {bookingItem && (
        <PlannerBookingForm
          kind={bookingItem.kind}
          item={bookingItem.item}
          query={query}
          destinations={destinations}
          blockedReason={selectedBookingBlockedReason}
          onClose={() => setBookingItem(null)}
          onSuccess={() => {
            setBookingItem(null);
            reload((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}
