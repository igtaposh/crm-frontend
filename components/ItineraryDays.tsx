import { Plus, Trash2 } from "lucide-react";
import Button from "./Button";
import Input from "./Input";
import type { Row } from "@/constraints/records";

export function newDay(number: number): Row {
  return { key: crypto.randomUUID(), day_number: number };
}

export function dayPayload(days: Row[]) {
  return days.map((day) => ({
    id: day.id,
    day_number: Number(day.day_number),
    title: day.title?.trim() || null,
    description: day.description?.trim() || null,
    starting_point: day.starting_point?.trim() || null,
    ending_point: day.ending_point?.trim() || null,
    distance_km:
      day.distance_km == null || day.distance_km === ""
        ? null
        : Number(day.distance_km),
    travel_duration: day.travel_duration?.trim() || null,
  }));
}

export default function ItineraryDays({
  days,
  change,
  startDate,
}: {
  days: Row[];
  change: (days: Row[]) => void;
  startDate?: string;
}) {
  function add() {
    const next = Math.max(0, ...days.map((day) => Number(day.day_number))) + 1;
    change([...days, newDay(next)]);
  }
  function update(index: number, key: string, value: string) {
    change(
      days.map((day, i) => (i === index ? { ...day, [key]: value } : day)),
    );
  }
  const startsAtZero = days.some((day) => String(day.day_number) === "0");
  return (
    <section
      className="col-span-full grid min-w-0 gap-3"
      aria-label="Itinerary days"
    >
      <h3 className="font-semibold">Itinerary days</h3>
      {days.map((day, index) => {
        const number = day.day_number;
        const label = `Day ${number}`;
        const date = startDate ? new Date(startDate + "T12:00:00") : null;
        if (date)
          date.setDate(
            date.getDate() + Number(number) - (startsAtZero ? 0 : 1),
          );
        return (
          <fieldset
            key={day.id || day.key}
            className="grid min-w-0 gap-3 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-2"
          >
            <div className="col-span-full flex items-center justify-between gap-2">
              <strong className="text-sm text-primary">
                {label}
                {date &&
                  Number.isFinite(date.getTime()) &&
                  ` · ${date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`}
              </strong>
              <button
                type="button"
                className="flex items-center gap-1 text-xs font-medium text-danger"
                aria-label={`Remove day ${number}`}
                onClick={() => change(days.filter((_, i) => i !== index))}
              >
                <Trash2 size={14} />
                Remove
              </button>
            </div>
            <Input
              label="Day number"
              required
              type="number"
              min={0}
              max={2147483647}
              step={1}
              value={number}
              onChange={(e) => update(index, "day_number", e.target.value)}
            />
            <Input
              label="Title"
              aria-label={`${label} title`}
              maxLength={200}
              value={day.title || ""}
              onChange={(e) => update(index, "title", e.target.value)}
            />
            <label className="col-span-full grid gap-1.5 text-[13px] font-medium">
              Description
              <textarea
                aria-label={`${label} description`}
                className="min-w-0 rounded-lg border border-line bg-panel p-3 text-sm font-normal"
                rows={3}
                value={day.description || ""}
                onChange={(e) => update(index, "description", e.target.value)}
              />
            </label>
            <Input
              label="Starting point"
              aria-label={`${label} starting point`}
              maxLength={150}
              value={day.starting_point || ""}
              onChange={(e) => update(index, "starting_point", e.target.value)}
            />
            <Input
              label="Ending point"
              aria-label={`${label} ending point`}
              maxLength={150}
              value={day.ending_point || ""}
              onChange={(e) => update(index, "ending_point", e.target.value)}
            />
            <Input
              label="Distance (km)"
              aria-label={`${label} distance (km)`}
              type="number"
              min={0}
              max={999999.99}
              step={0.01}
              value={day.distance_km ?? ""}
              onChange={(e) => update(index, "distance_km", e.target.value)}
            />
            <Input
              label="Travel duration"
              aria-label={`${label} travel duration`}
              placeholder="e.g. 2 hr 30 min"
              maxLength={50}
              value={day.travel_duration || ""}
              onChange={(e) => update(index, "travel_duration", e.target.value)}
            />
          </fieldset>
        );
      })}
      <Button type="button" variant="outline" onClick={add}>
        <Plus size={15} />
        Add day
      </Button>
    </section>
  );
}
