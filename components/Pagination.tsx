import { ChevronLeft, ChevronRight } from "lucide-react";
export default function Pagination({
  page,
  total,
  change,
}: {
  page: number;
  total: number;
  change: (page: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 justify-end">
      <small className="text-xs text-muted mr-auto">{total} records</small>
      <button
        type="button"
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => change(page - 1)}
      >
        <ChevronLeft size={15} />
      </button>
      {page} / {Math.max(1, Math.ceil(total / 12))}
      <button
        type="button"
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
        aria-label="Next page"
        disabled={page * 12 >= total}
        onClick={() => change(page + 1)}
      >
        <ChevronRight size={15} />
      </button>
    </div>
  );
}
