export default function StatusBadge({ status }: { status: string }) {
  const color = [
    "active",
    "paid",
    "success",
    "completed",
    "confirmed",
    "accepted",
  ].includes(status)
    ? "success"
    : ["inactive", "cancelled", "suspended", "failed", "rejected"].includes(
          status,
        )
      ? "error"
      : ["pending", "draft", "partial", "initiated"].includes(status)
        ? "warning"
        : "info";
  const variants = {
    success: "bg-success/10 text-green-700 dark:text-success",
    error: "bg-danger/10 text-red-700 dark:text-danger",
    warning: "bg-warning/10 text-amber-800 dark:text-warning",
    info: "bg-info/10 text-blue-700 dark:text-info",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 border border-current px-2 py-0.5 text-xs font-bold capitalize ${variants[color]}`}
    >
      <span className="size-1.5 bg-current" />
      {status || "—"}
    </span>
  );
}
