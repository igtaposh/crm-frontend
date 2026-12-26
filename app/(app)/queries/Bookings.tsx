"use client";
import { useState, useEffect, useCallback, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  BedDouble,
  Bus,
  RefreshCw,
  Paperclip,
  MessageCircle,
} from "lucide-react";
import { api, message } from "@/api/base_url";
import RecordValue from "@/components/RecordValue";
import Button from "@/components/Button";
import Input from "@/components/Input";
import Popup from "@/components/Popup";
import ErrorMessage from "@/components/Error";
import { label, money, type Row } from "@/constraints/records";
import { toast } from "@/redux/provider";

const field = "w-full border border-line bg-panel p-2.5 text-sm text-ink";
const dateTime = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

export default function Bookings({
  id,
  destinations,
  canBookHotel,
  canBookTransport,
}: {
  id: string;
  destinations: Row[];
  canBookHotel: boolean;
  canBookTransport: boolean;
}) {
  const searchParams = useSearchParams();
  const requestedKind = searchParams.get("book") || "";
  const requestedResource = searchParams.get("resource") || "";
  const [bookingLinkHandled, setBookingLinkHandled] = useState(false);
  function canResend(type: string) {
    if (["hotel_request", "hotel_confirmation"].includes(type))
      return canBookHotel;
    if (["transport_request", "transport_confirmation"].includes(type))
      return canBookTransport;
    return false;
  }

  const [data, setData] = useState<Row | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState("");
  const [resource, setResource] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [request, setRequest] = useState("");
  const [detail, setDetail] = useState("");
  const url = `/bookings/${id}`;
  const refresh = useCallback(async () => {
    try {
      const bookingData = (await api.get(url)).data;
      setData(bookingData);

      if (canBookHotel && destinations.length) {
        try {
          const hotelLists = await Promise.all(
            destinations.map((destination) => {
              const destinationId =
                destination.id || destination.destination_id;
              return api.get(`/hotel/all/destination/${destinationId}`);
            }),
          );
          const hotels = hotelLists.flatMap((result) =>
            result.data.data.map((hotel: Row) => ({
              ...hotel,
              destination_id: hotel.destinations,
            })),
          );
          setData({ ...bookingData, hotels });
        } catch {
          // Keep the hotels already included in the booking response.
        }
      }
    } catch (e) {
      setError(message(e));
    }
  }, [url, destinations, canBookHotel]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 20000);
    return () => clearInterval(timer);
  }, [refresh]);
  useEffect(() => {
    if (
      !data ||
      bookingLinkHandled ||
      !["hotel", "transport"].includes(requestedKind)
    )
      return;

    setBookingLinkHandled(true);
    const canBook =
      requestedKind === "hotel" ? canBookHotel : canBookTransport;
    const canStart =
      data.itinerary_id &&
      !["cancelled", "completed"].includes(data.status);

    if (!canBook || !canStart || data.booking_error) {
      setError(
        data.booking_error ||
          "Attach an active itinerary and keep the query open before booking.",
      );
      return;
    }

    const services =
      requestedKind === "hotel" ? data.hotels : data.vehicles;
    const firstDate =
      [data.today, data.date_from].filter(Boolean).sort().at(-1) ||
      data.date_from;
    setKind(requestedKind);
    setResource(requestedResource || services[0]?.id || "");
    setStart(firstDate);
    setEnd(data.date_to);
    setRequest(crypto.randomUUID());
  }, [
    data,
    bookingLinkHandled,
    requestedKind,
    requestedResource,
    canBookHotel,
    canBookTransport,
  ]);
  if (!data)
    return error ? (
      <ErrorMessage text={error} />
    ) : (
      <p className="text-muted">Loading bookings…</p>
    );
  const hotel = kind === "hotel";
  const resources: Row[] = hotel ? data.hotels : data.vehicles;
  const selected = resources.find((r) => r.id === resource);
  const nights = (Date.parse(end) - Date.parse(start)) / 86400000;
  const booking = data.bookings.find((b: Row) => b.id === detail);
  const d = booking?.details;
  const earliest = [data.today, data.date_from].filter(Boolean).sort().at(-1);
  const enabled =
    data.itinerary_id &&
    !["cancelled", "completed"].includes(data.status);
  function open(type: string) {
    if (data?.booking_error || !enabled) {
      const action = type === "hotel" ? "book a hotel" : "book transport";
      setError(
        `Cannot ${action}. ${data?.booking_error || "Select an open query with an active itinerary in this branch."}`,
      );
      return;
    }
    setError("");
    setKind(type);
    setResource(
      type === "hotel"
        ? data?.hotels[0]?.id || ""
        : data?.vehicles[0]?.id || "",
    );
    setStart(earliest);
    setEnd(data?.date_to);
    setRequest(crypto.randomUUID());
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api.post(url, {
        ...Object.fromEntries(new FormData(e.currentTarget)),
        kind,
        request_id: request,
        resource_id: resource,
        destination_id: selected?.destination_id,
        start_date: start,
        end_date: end,
      });
      setKind("");
      toast("Booking saved. Check WhatsApp history for submission status.");
      await refresh();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function retry(mid: string, renew = false) {
    setBusy(true);
    setError("");
    try {
      await api.post(url + (renew ? "/renew/" : "/retry/") + mid);
      toast("Message queued");
      await refresh();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function download(m: Row) {
    try {
      const result = await api.get(`${url}/file/${m.id}`, {
        responseType: "blob",
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(result.data);
      link.download = m.attachment;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch {
      toast("Could not download this document.");
    }
  }
  function history(items: Row[]) {
    return (
      <section className="grid gap-3 min-w-0">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <MessageCircle size={17} />
          WhatsApp history · {items.length}
        </h3>
        {!items.length && (
          <p className="text-sm text-muted">No messages yet.</p>
        )}
        {items.map((m) => {
          const link =
            "https://wa.me/91" +
            m.recipient_phone +
            "?text=" +
            encodeURIComponent(m.content);
          return (
            <article
              key={m.id}
              className="min-w-0 border border-line bg-emerald-500/8 p-4 text-sm"
            >
              <div className="flex flex-wrap justify-between gap-2">
                <strong>
                  {m.recipient_name} · {m.recipient_phone || "No number"}
                </strong>
                <span className="bg-panel px-2 py-1 text-xs capitalize">
                  {m.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">
                {label(m.notification_type)} ·{" "}
                {m.sent_at
                  ? "Sent "
                  : m.status === "received"
                    ? "Received "
                    : "Created "}
                {dateTime(m.sent_at || m.created_at)}
              </p>
              <p className="my-3 whitespace-pre-wrap wrap-anywhere leading-relaxed">
                {m.content}
              </p>
              {m.attachment && (
                <p className="mb-2 flex items-center gap-1 text-xs">
                  <Paperclip size={14} />
                  {m.notification_type === "itinerary_followup" ||
                  data?.can_download_invoice ? (
                    <button
                      type="button"
                      className="underline"
                      onClick={() => download(m)}
                    >
                      {m.attachment}
                    </button>
                  ) : (
                    m.attachment
                  )}{" "}
                  · Attach separately when sending manually
                </p>
              )}
              {m.failure_reason && (
                <p className="mb-2 text-xs text-danger">{m.failure_reason}</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(m.content);
                      toast("Message copied");
                    } catch {
                      toast(
                        "Clipboard unavailable. Select the message to copy.",
                      );
                    }
                  }}
                >
                  Copy Message
                </Button>
                {m.recipient_phone && (
                  <a
                    href={link}
                    target="_blank"
                    rel="noreferrer"
                    className="self-center px-2 py-2 text-[13px] font-semibold text-primary-hover"
                  >
                    Open WhatsApp
                  </a>
                )}
                {canResend(m.notification_type) &&
                  (m.status === "failed" ||
                    (m.status === "generated" && m.failure_reason)) && (
                    <Button loading={busy} onClick={() => retry(m.id)}>
                      Resend Message
                    </Button>
                  )}
              </div>
            </article>
          );
        })}
      </section>
    );
  }
  return (
    <section className="grid min-w-0 gap-5">
      {!kind && !detail && <ErrorMessage text={error} />}
      {["hotel", "transport"].map((type) => {
        const isHotel = type === "hotel";
        const bookings = data.bookings.filter(
          (item: Row) => item.kind === type,
        );
        const resources: Row[] = isHotel ? data.hotels : data.vehicles;
        const destinations = data.destinations || [];
        const recommended = resources
          .map((item: Row) => {
            const matches = isHotel
              ? destinations.some(
                  (destination: Row) => destination.id === item.destination_id,
                )
              : (item.destination_ids || []).some((id: string) =>
                  destinations.some(
                    (destination: Row) => destination.id === id,
                  ),
                );
            return { item, matches };
          })
          .sort((a: Row, b: Row) => Number(b.matches) - Number(a.matches));

        return (
          <section key={type} className="grid min-w-0 gap-2">
            <h3 className="font-semibold">
              {isHotel ? "Hotels" : "Transport"}
            </h3>
            {bookings.length ? (
              <div className="flex gap-3 overflow-x-auto pb-2">
                {bookings.map((booking: Row) => {
                  const resource = booking.details.resource;
                  const relatedMessage = data.messages.find(
                    (item: Row) => item.booking_id === booking.id,
                  );
                  const confirmed = [
                    "confirmed",
                    "accepted",
                    "success",
                    "completed",
                  ].includes(booking.status);
                  const response = booking.response || {};
                  return (
                    <article
                      key={booking.id}
                      className="grid w-72 shrink-0 gap-2 border border-line p-3 text-sm"
                    >
                      <div className="grid grid-cols-[4rem_1fr] gap-3">
                        <img
                          className="size-16 object-cover bg-soft"
                          src={
                            resource.cover_image_link ||
                            resource.image_link ||
                            "/summit.jpg"
                          }
                          alt=""
                        />
                        <div className="min-w-0">
                          <strong className="block truncate">
                            {resource.name}
                          </strong>
                          <span className="text-xs text-muted">
                            {isHotel
                              ? resource.phone || "No phone listed"
                              : [resource.vehicle_type, resource.vehicle_number]
                                  .filter(Boolean)
                                  .join(" · ")}
                          </span>
                          <p className="text-xs text-muted">
                            {resource.location ||
                              resource.destination_names ||
                              "Location not listed"}
                          </p>
                        </div>
                      </div>
                      <p>
                        <span className="text-muted">Booking status </span>
                        <strong className="capitalize">{booking.status}</strong>
                      </p>
                      <p className="text-xs text-muted">
                        Start ·{" "}
                        {booking.details.start_date || booking.details.travel}
                      </p>
                      <p className="text-xs">
                        Price ·{" "}
                        {resource.base_price != null
                          ? money(resource.base_price, resource.currency)
                          : "Not listed"}
                      </p>
                      {confirmed && isHotel && (
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <p>
                            Room ·{" "}
                            {response.room_number ||
                              booking.details.room_number ||
                              "—"}
                          </p>
                          <p>
                            Meal ·{" "}
                            {response.meal_type ||
                              booking.details.meal_type ||
                              "—"}
                          </p>
                          <p className="col-span-2">
                            Room type ·{" "}
                            {response.room_type ||
                              booking.details.room_type ||
                              "—"}
                          </p>
                        </div>
                      )}
                      {booking.status === "pending" && relatedMessage && (
                        <Button
                          variant="outline"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(
                                relatedMessage.content,
                              );
                              toast("Message copied");
                            } catch {
                              toast(
                                "Clipboard unavailable. Select the message to copy.",
                              );
                            }
                          }}
                        >
                          Copy message
                        </Button>
                      )}
                      {isHotel && (
                        <button
                          type="button"
                          className="text-left text-xs text-primary-hover underline"
                          onClick={() => setDetail(booking.id)}
                        >
                          View booking
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="grid min-h-40 gap-3 border border-line bg-soft p-3">
                {recommended.length > 0 && (
                  <div className="flex gap-3 overflow-x-auto pb-1">
                    {recommended.map(
                      ({ item, matches }: { item: Row; matches: boolean }) => (
                        <article
                          key={item.id}
                          className="w-48 shrink-0 border border-line bg-panel p-2"
                        >
                          <img
                            className="h-24 w-full object-cover bg-soft"
                            src={
                              item.cover_image_link ||
                              item.image_link ||
                              "/summit.jpg"
                            }
                            alt=""
                          />
                          <strong className="mt-2 block truncate text-sm">
                            {item.name}
                          </strong>
                          <p className="text-xs text-muted">
                            {isHotel
                              ? item.location ||
                                item.destination_name ||
                                (matches
                                  ? "Destination match"
                                  : "Other destination")
                              : [item.vehicle_type, item.vehicle_number]
                                  .filter(Boolean)
                                  .join(" · ")}
                          </p>
                        </article>
                      ),
                    )}
                  </div>
                )}
                {(isHotel ? canBookHotel : canBookTransport) ? (
                  <Button
                    className="justify-self-center self-center"
                    onClick={() => open(type)}
                  >
                    {isHotel ? <BedDouble size={16} /> : <Bus size={16} />}
                    {isHotel ? "Book hotel" : "Book transport"}
                  </Button>
                ) : (
                  <p className="self-center text-center text-sm text-muted">
                    No booking available.
                  </p>
                )}
              </div>
            )}
          </section>
        );
      })}
      <section className="grid gap-2">
        <h3 className="font-semibold">WhatsApp details</h3>
        {!data.messages.length && (
          <p className="text-sm text-muted">No messages sent.</p>
        )}
        {data.messages.map((item: Row) => (
          <article
            key={item.id}
            className="grid gap-2 border border-line p-3 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{label(item.notification_type)}</strong>
              <span className="text-xs text-muted">
                {dateTime(item.sent_at || item.created_at)}
              </span>
              <span className="capitalize">{item.status}</span>
              <details className="ml-auto">
                <summary className="btn border-line shadow-none hover:bg-hover">
                  View sent message
                </summary>
                <p className="mt-2 whitespace-pre-wrap text-sm">
                  {item.content}
                </p>
                {item.status === "failed" &&
                  canResend(item.notification_type) && (
                    <Button loading={busy} onClick={() => retry(item.id)}>
                      Resend message
                    </Button>
                  )}
              </details>
            </div>
          </article>
        ))}
        {(!data.messages.length ||
          data.messages.every((item: Row) => item.status === "failed")) &&
          (data.client_phone || data.phone) && (
            <a
              className="btn btn-primary justify-self-start"
              href={`https://wa.me/${String(data.client_phone || data.phone).replace(/\D/g, "")}?text=${encodeURIComponent(data.messages[0]?.content || `Hello ${data.client || "there"},`)}`}
              target="_blank"
              rel="noreferrer"
            >
              Send WhatsApp
            </a>
          )}
      </section>
      {booking && (
        <Popup drawer title={d.resource.name} close={() => setDetail("")}>
          <div className="grid gap-4 text-sm">
            <strong className="capitalize">
              {booking.kind} · {booking.status}
            </strong>
            <p>
              {d.client} · {d.guests}
              <br />
              {d.travel}
              <br />
              {[d.category, d.requirements, d.meal_type, d.notes]
                .filter(Boolean)
                .join(" • ")}
            </p>
            <p>
              Requested {dateTime(booking.created_at)}
              {booking.created_by_name && (
                <>
                  {" "}
                  by <RecordValue row={booking} field="created_by_name" />
                </>
              )}
              {booking.sent_at && ` · Submitted ${dateTime(booking.sent_at)}`}
            </p>
            {booking.response ? (
              <div className="bg-soft p-3">
                <strong>
                  Supplier response · {dateTime(booking.responded_at)}
                </strong>
                {Object.entries(booking.response).map(([key, v]) =>
                  v ? (
                    <p key={key}>
                      {label(key)}: {String(v)}
                    </p>
                  ) : null,
                )}
                {booking.email_status && (
                  <p>Client email: {booking.email_status}</p>
                )}
              </div>
            ) : (
              <div>
                Response link expires {dateTime(booking.expires_at)}
                {(booking.kind === "hotel" ? canBookHotel : canBookTransport) &&
                  enabled &&
                  Date.parse(booking.expires_at) <= Date.now() && (
                    <Button
                      loading={busy}
                      onClick={() => retry(booking.id, true)}
                    >
                      Send a new link
                    </Button>
                  )}
              </div>
            )}
            <ErrorMessage text={error} />
            {history(data.messages.filter((m: Row) => m.booking_id === detail))}
          </div>
        </Popup>
      )}
      {kind && (
        <Popup
          drawer
          title={hotel ? "Book Hotel" : "Book Transport"}
          close={() => {
            if (!busy) {
              setKind("");
              setError("");
            }
          }}
        >
          <form onSubmit={submit} className="grid gap-4 text-sm">
            <div className="grid grid-cols-2 gap-3 bg-canvas p-3">
              <Input disabled label="Client name" value={data.client} />
              <Input disabled label="Booking status" value="Pending" />
              <Input disabled label="Adults" value={data.adults} />
              <Input disabled label="Children" value={data.childs} />
              <Input
                disabled
                label="Total pax"
                value={data.adults + data.childs}
              />
            </div>
            <label>
              {hotel ? "Hotel name" : "Vehicle"}
              <select
                className={field}
                required
                value={resource}
                onChange={(e) => setResource(e.target.value)}
              >
                <option value="">Select {hotel ? "hotel" : "vehicle"}</option>
                {resources.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                    {hotel
                      ? ""
                      : " · " +
                        r.vehicle_number +
                        (r.attached
                          ? " · Selected for query"
                          : " · Route match")}
                  </option>
                ))}
              </select>
            </label>
            {!resources.length && (
              <p className="text-muted">
                No matching {hotel ? "hotels" : "vehicles"}. Check the query
                selections and supplier records.
              </p>
            )}
            {selected && (
              <div className="grid grid-cols-2 gap-3">
                {(hotel
                  ? ["phone"]
                  : [
                      "vehicle_type",
                      "vehicle_number",
                      "phone",
                      "destination_names",
                      "operator",
                      "operator_phone",
                    ]
                ).map((k) => (
                  <Input
                    key={k}
                    label={label(k)}
                    disabled
                    value={selected[k] || "Not listed"}
                  />
                ))}
              </div>
            )}
            <Input
              label={hotel ? "Room type" : "Seat type"}
              name={hotel ? "room_type" : "seat_type"}
              required
              maxLength={80}
            />
            <Input
              label={hotel ? "Room requirements" : "Seat requirements"}
              name="requirements"
              required
              maxLength={150}
            />
            {hotel && (
              <label>
                Meal type
                <select name="meal_type" className={field}>
                  {[
                    "EP · Room only",
                    "CP · Breakfast",
                    "MAP · Breakfast and dinner",
                    "AP · All meals",
                  ].map((v) => (
                    <option key={v} value={v.split(" ")[0]}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Input
                label={hotel ? "Check-in date" : "Travel date"}
                type="date"
                required
                min={earliest}
                max={data.date_to}
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
              {hotel && (
                <>
                  <Input
                    label="Check-out date"
                    type="date"
                    required
                    min={start}
                    max={data.date_to}
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                  <Input
                    label="Total days"
                    disabled
                    value={nights > 0 ? nights + 1 : ""}
                  />
                  <Input
                    label="Total nights"
                    disabled
                    value={nights > 0 ? nights : ""}
                  />
                </>
              )}
            </div>
            <label>
              Notes
              <textarea className={field} name="notes" maxLength={180} />
            </label>
            <ErrorMessage text={error} />
            <Button
              loading={busy}
              disabled={!selected || (hotel && !(nights > 0))}
            >
              Create booking and request confirmation
            </Button>
          </form>
        </Popup>
      )}
    </section>
  );
}
