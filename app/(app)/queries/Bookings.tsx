"use client";
import { useState, useEffect, useCallback, type FormEvent } from "react";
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
import { label, type Row } from "@/constraints/records";
import { toast } from "@/redux/provider";

const field = "w-full border border-line bg-panel p-2.5 text-sm text-ink";
const dateTime = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

export default function Bookings({
  id,
  canBookHotel,
  canBookTransport,
}: {
  id: string;
  canBookHotel: boolean;
  canBookTransport: boolean;
}) {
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
  const [destination, setDestination] = useState("");
  const [resource, setResource] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [request, setRequest] = useState("");
  const [detail, setDetail] = useState("");
  const url = `/bookings/${id}`;
  const refresh = useCallback(async () => {
    try {
      setData((await api.get(url)).data);
    } catch (e) {
      setError(message(e));
    }
  }, [url]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 20000);
    return () => clearInterval(timer);
  }, [refresh]);
  if (!data)
    return error ? (
      <ErrorMessage text={error} />
    ) : (
      <p className="text-muted">Loading bookings…</p>
    );
  const hotel = kind === "hotel";
  const resources: Row[] = hotel
    ? data.hotels.filter((h: Row) => h.destination_id === destination)
    : data.vehicles;
  const selected = resources.find((r) => r.id === resource);
  const nights = (Date.parse(end) - Date.parse(start)) / 86400000;
  const booking = data.bookings.find((b: Row) => b.id === detail);
  const d = booking?.details;
  const earliest = [data.today, data.date_from].filter(Boolean).sort().at(-1);
  const enabled =
    data.itinerary_id && !["cancelled", "completed"].includes(data.status);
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
    setDestination(
      data?.hotels[0]?.destination_id || data?.destinations[0]?.id || "",
    );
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
        destination_id: destination,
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
    <section className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {canBookHotel && (
          <Button onClick={() => open("hotel")}>
            <BedDouble size={16} />
            Book Hotel
          </Button>
        )}
        {canBookTransport && (
          <Button onClick={() => open("transport")}>
            <Bus size={16} />
            Book Transport
          </Button>
        )}
        <Button
          variant="ghost"
          onClick={() => {
            setError("");
            void refresh();
          }}
        >
          <RefreshCw size={14} />
          Refresh
        </Button>
      </div>
      {!kind && !detail && <ErrorMessage text={error} />}
      {data.bookings.map((b: Row) => (
        <button
          type="button"
          key={b.id}
          onClick={() => setDetail(b.id)}
          className="border border-line p-3 text-left text-sm hover:bg-canvas"
        >
          <strong>{b.details.resource.name}</strong>
          {b.supplier_unavailable && (
            <small className="ml-1 text-danger">No longer available</small>
          )}{" "}
          · <span className="capitalize">{b.status}</span>
          <p className="mt-1 text-xs text-muted">{b.details.travel}</p>
        </button>
      ))}
      <details>
        <summary className="cursor-pointer text-sm font-semibold">
          WhatsApp messages ({data.messages.length})
        </summary>
        <div className="mt-3">{history(data.messages)}</div>
      </details>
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
            {hotel && (
              <label>
                Destination
                <select
                  required
                  className={field}
                  value={destination}
                  onChange={(e) => {
                    setDestination(e.target.value);
                    setResource(
                      data.hotels.find(
                        (h: Row) => h.destination_id === e.target.value,
                      )?.id || "",
                    );
                  }}
                >
                  {data.destinations.map((r: Row) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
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
