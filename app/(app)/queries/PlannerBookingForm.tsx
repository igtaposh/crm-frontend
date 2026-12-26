"use client";
import { useState, type FormEvent } from "react";
import { api, message } from "@/api/base_url";
import Button from "@/components/Button";
import ErrorMessage from "@/components/Error";
import Input from "@/components/Input";
import Popup from "@/components/Popup";
import type { Row } from "@/constraints/records";
import { toast } from "@/redux/provider";

const selectStyle = "w-full border border-line bg-panel p-2.5 text-sm text-ink";

const mealOptions = [
  { value: "EP", label: "EP · Room only" },
  { value: "CP", label: "CP · Breakfast" },
  { value: "MAP", label: "MAP · Breakfast and dinner" },
  { value: "AP", label: "AP · All meals" },
];

type Props = {
  kind: "hotel" | "transport";
  item: Row;
  query: Row;
  destinations: Row[];
  blockedReason?: string;
  onClose: () => void;
  onSuccess: () => void;
};

// Beginner-friendly booking drawer used on the Query Planner page
// for both hotels and transport vehicles.
export default function PlannerBookingForm({
  kind,
  item,
  query,
  destinations,
  blockedReason = "",
  onClose,
  onSuccess,
}: Props) {
  const isHotel = kind === "hotel";

  // Do not allow booking dates in the past (matches backend validation).
  const earliestDate =
    query.today && query.today > query.date_from
      ? query.today
      : query.date_from;

  const [startDate, setStartDate] = useState(earliestDate);
  const [endDate, setEndDate] = useState(query.date_to);
  // Keep one request ID per form open so accidental retries do not duplicate bookings.
  const [requestId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Calculate total nights and days for hotel stays.
  const nights =
    isHotel && endDate > startDate
      ? Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86400000)
      : 0;
  const days = nights > 0 ? nights + 1 : 0;

  // Find the readable destination name for a hotel.
  const hotelDestination =
    destinations.find((d) => d.id === item.destinations)?.title ||
    "Trip destination";

  // Count total passengers.
  const totalPax = Number(query.adults || 0) + Number(query.childs || 0);

  // Check if dates are valid before enabling submit.
  const hasInvalidHotelDates = isHotel && nights <= 0;
  const cannotSubmit = busy || Boolean(blockedReason) || hasInvalidHotelDates;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cannotSubmit) return;

    setBusy(true);
    setError("");

    const formData = new FormData(event.currentTarget);

    // Build request body matching POST /api/bookings/:id.
    const payload: Record<string, unknown> = {
      kind,
      request_id: requestId,
      resource_id: item.id,
      start_date: startDate,
      end_date: isHotel ? endDate : startDate,
      requirements: String(formData.get("requirements") || "").trim(),
      notes: String(formData.get("notes") || "").trim(),
    };

    if (isHotel) {
      payload.destination_id = item.destinations;
      payload.room_type = String(formData.get("room_type") || "").trim();
      payload.meal_type = String(formData.get("meal_type") || "EP");
    } else {
      payload.seat_type = String(formData.get("seat_type") || "").trim();
    }

    try {
      await api.post(`/bookings/${query.id}`, payload);
      toast(
        isHotel
          ? "Hotel booking saved. Check WhatsApp history for status."
          : "Transport booking saved. Check WhatsApp history for status.",
      );
      onSuccess();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Popup
      drawer
      title={isHotel ? `Book Hotel · ${item.name}` : `Book Transport · ${item.name}`}
      close={() => {
        if (!busy) onClose();
      }}
    >
      <form onSubmit={handleSubmit} className="grid gap-4 text-sm">
        {/* Show a clear message if the query is not ready for booking yet */}
        <ErrorMessage text={blockedReason} />

        {/* Read-only trip and guest details */}
        <section className="grid grid-cols-2 gap-3 border-2 border-strong bg-soft p-3">
          <Input disabled label="Client name" value={query.client_name || ""} />
          <Input disabled label="Booking status" value="Pending" />
          <Input disabled label="Adults" value={query.adults ?? 0} />
          <Input disabled label="Children" value={query.childs ?? 0} />
          <Input disabled label="Total pax" value={totalPax} />
          <Input disabled label="Query no." value={query.quary_no || ""} />
        </section>

        {/* Read-only selected hotel or transport details */}
        <section className="grid grid-cols-2 gap-3 border-2 border-strong bg-canvas p-3">
          {isHotel ? (
            <>
              <Input disabled label="Hotel name" value={item.name || ""} />
              <Input disabled label="Destination" value={hotelDestination} />
              <Input
                disabled
                label="Phone"
                value={item.phone || "Not listed"}
              />
            </>
          ) : (
            <>
              <Input disabled label="Vehicle" value={item.name || ""} />
              <Input
                disabled
                label="Vehicle type"
                value={item.vehicle_type || "Not listed"}
              />
              <Input
                disabled
                label="Vehicle number"
                value={item.vehicle_number || "Not listed"}
              />
              <Input
                disabled
                label="Phone"
                value={item.phone || "Not listed"}
              />
              <Input
                disabled
                label="Routes"
                value={item.destination_names || "Not listed"}
              />
              <Input
                disabled
                label="Operator"
                value={item.operator || "Not listed"}
              />
              <Input
                disabled
                label="Operator phone"
                value={item.operator_phone || "Not listed"}
              />
            </>
          )}
        </section>

        {/* Room or seat details */}
        <Input
          label={isHotel ? "Room type" : "Seat type"}
          name={isHotel ? "room_type" : "seat_type"}
          placeholder={isHotel ? "e.g. Deluxe, Suite" : "e.g. AC Pushback, Standard"}
          required
          maxLength={80}
        />

        <Input
          label={isHotel ? "Room requirements" : "Seat requirements"}
          name="requirements"
          placeholder={
            isHotel
              ? "e.g. 1 double bed, extra mattress"
              : "e.g. 4 seats with luggage space"
          }
          required
          maxLength={150}
        />

        {isHotel && (
          <label className="grid gap-1.5 text-[13px] font-medium">
            Meal type *
            <select name="meal_type" required className={selectStyle}>
              {mealOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}

        {/* Date selection */}
        <div className="grid grid-cols-2 gap-3">
          <Input
            label={isHotel ? "Check-in date" : "Travel date"}
            type="date"
            name="start_date"
            required
            min={earliestDate}
            max={query.date_to}
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />

          {isHotel && (
            <>
              <Input
                label="Check-out date"
                type="date"
                name="end_date"
                required
                min={startDate}
                max={query.date_to}
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
              <Input
                label="Total days"
                disabled
                value={days > 0 ? days : ""}
              />
              <Input
                label="Total nights"
                disabled
                value={nights > 0 ? nights : ""}
              />
            </>
          )}
        </div>

        {hasInvalidHotelDates && (
          <p className="text-xs text-danger">
            Check-out date must be after check-in date.
          </p>
        )}

        {/* Optional notes */}
        <label className="grid gap-1.5 text-[13px] font-medium">
          Notes
          <textarea
            className={selectStyle}
            name="notes"
            rows={3}
            maxLength={180}
            placeholder="Any special instructions for the supplier"
          />
        </label>

        <ErrorMessage text={error} />

        {/* Sticky drawer footer buttons */}
        <div className="record-actions flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={cannotSubmit}>
            Create booking and request confirmation
          </Button>
        </div>
      </form>
    </Popup>
  );
}
