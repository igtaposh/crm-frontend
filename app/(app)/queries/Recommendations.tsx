import { BedDouble, Bus, Check, Plus, Star } from "lucide-react";
import { money, type Row } from "@/constraints/records";
import Button from "@/components/Button";

type Props = {
  kind: "hotel" | "transport";
  items: Row[];
  query: Row;
  destinations: Row[];
  selected: string[];
  choose?: (id: string) => void;
  book?: (item: Row) => void;
};

export default function Recommendations({
  kind,
  items,
  query,
  destinations,
  selected,
  choose,
  book,
}: Props) {
  const hotel = kind === "hotel";
  const Icon = hotel ? BedDouble : Bus;
  const title = hotel ? "Hotel recommendations" : "Transport recommendations";
  const ranked = items
    .map((item) => {
      const matches = destinations.filter((d) =>
        hotel
          ? item.destinations === d.id
          : item.destination_ids?.length
            ? item.destination_ids.includes(d.id)
            : item.location?.toLowerCase().includes(d.title.toLowerCase()),
      );
      const rateValid =
        item.price_valid_from <= query.date_from &&
        item.price_valid_to >= query.date_to;
      return {
        item,
        matches,
        rateValid,
        chosen: selected.includes(item.id),
      };
    })
    .sort(
      (a, b) =>
        Number(b.chosen) - Number(a.chosen) ||
        b.matches.length - a.matches.length ||
        Number(b.rateValid) - Number(a.rateValid) ||
        (hotel ? b.item.stars - a.item.stars : 0) ||
        a.item.base_price - b.item.base_price,
    );
  return (
    <section
      className="flex min-h-0 min-w-0 flex-col bg-panel"
      aria-label={title}
    >
      <header className="flex items-center gap-2 border-b border-line px-5 py-4">
        <Icon size={18} className="text-primary-hover" />
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="ml-auto bg-soft px-2 py-0.5 text-xs text-muted">
          {ranked.length}
        </span>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-5">
        {!ranked.length && (
          <p className="py-5 text-sm text-muted">
            {hotel
              ? "No active hotels match these destinations and currency."
              : "No active vehicles match this branch and currency."}
          </p>
        )}
        {ranked.map(({ item, matches, rateValid, chosen }) => (
          <article
            key={item.id}
            className="flex items-center gap-3 border-b border-line py-4 last:border-none"
          >
            {item.cover_image_link ? (
              <img
                src={item.cover_image_link}
                alt=""
                loading="lazy"
                className="size-16 shrink-0 object-cover xl:h-20 xl:w-24"
              />
            ) : (
              <div className="grid size-16 shrink-0 place-items-center bg-soft text-primary-hover">
                <Icon size={26} />
              </div>
            )}
            <div className="grid min-w-0 flex-1 gap-1">
              <p className="text-xs text-muted">
                {matches.map((d) => d.title).join(" · ") || "Other vehicle"}
                {!hotel && item.vehicle_type && ` · ${item.vehicle_type}`}
              </p>
              <h3 className="break-words text-sm font-semibold">{item.name}</h3>
              {!hotel && item.destination_names && (
                <p className="text-xs text-muted">{item.destination_names}</p>
              )}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {hotel && item.stars > 0 && (
                  <span className="flex items-center gap-1">
                    <Star size={12} className="fill-amber-400 text-amber-400" />
                    {item.stars}
                  </span>
                )}
                <span className="font-medium">
                  {money(item.base_price, item.currency)}
                </span>
                {!rateValid && (
                  <span className="text-amber-700 dark:text-warning">
                    Check rate dates
                  </span>
                )}
              </div>
            </div>
            <div className="grid shrink-0 justify-items-end gap-1">
              {book && (
                <Button
                  type="button"
                  variant="primary"
                  className="px-2.5 text-xs"
                  aria-label={`${hotel ? "Book hotel" : "Book transport"}: ${item.name}`}
                  onClick={() => book(item)}
                >
                  Book
                </Button>
              )}
              {choose ? (
                <Button
                  variant={chosen ? "secondary" : "outline"}
                  type="button"
                  aria-pressed={chosen}
                  aria-label={`${chosen ? "Remove" : "Add"} ${item.name}`}
                  onClick={() => choose(item.id)}
                  className="px-2.5"
                >
                  {chosen ? <Check size={16} /> : <Plus size={16} />}
                  <span className="hidden xl:inline">
                    {chosen ? "Added" : "Add"}
                  </span>
                </Button>
              ) : (
                chosen && (
                  <span className="text-xs font-semibold text-primary-hover">
                    On query
                  </span>
                )
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
