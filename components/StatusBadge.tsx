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
      : ["pending", "partial", "initiated"].includes(status)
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
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${variants[color]}`}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {status || "—"}
    </span>
  );
}
