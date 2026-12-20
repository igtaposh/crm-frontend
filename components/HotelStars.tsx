import { Star } from "lucide-react";
import { useState } from "react";

export default function HotelStars({ initial }: { initial: number }) {
  const [rating, setRating] = useState(initial);
  const [hover, setHover] = useState(0);
  const display = hover || rating;

  return (
    <fieldset className="col-span-full min-w-0">
      <legend className="text-[13px] font-medium">Hotel rating *</legend>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <div className="flex">
          {[1, 2, 3, 4, 5].map((value) => (
            <label
              key={value}
              className="relative cursor-pointer"
              onMouseEnter={() => setHover(value)}
              onMouseLeave={() => setHover(0)}
            >
              <input
                className="peer sr-only"
                type="radio"
                name="stars"
                aria-label={value === 1 ? "1 star" : `${value} stars`}
                required
                value={value}
                checked={rating === value}
                onChange={() => setRating(value)}
                onKeyDown={() => setHover(0)}
              />
              <span className="grid size-10 place-items-center rounded-lg peer-focus-visible:ring-2 peer-focus-visible:ring-primary">
                <Star
                  aria-hidden="true"
                  size={28}
                  strokeWidth={1.5}
                  className={
                    value <= display
                      ? "fill-amber-400 text-amber-500"
                      : "text-muted"
                  }
                />
              </span>
            </label>
          ))}
        </div>
        <span className="text-sm text-muted">
          {display ? `${display} / 5` : "Select rating"}
        </span>
      </div>
    </fieldset>
  );
}
