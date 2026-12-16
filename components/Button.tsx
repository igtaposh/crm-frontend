import { LoaderCircle } from "lucide-react";
export default function Button({
  loading,
  variant = "primary",
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
}) {
  const variants = {
    primary:
      "bg-primary-hover text-white hover:brightness-110 dark:bg-primary dark:text-sidebar",
    secondary: "bg-soft text-ink hover:bg-canvas",
    outline: "border border-line bg-panel hover:bg-canvas hover:text-primary",
    ghost: "text-primary hover:bg-canvas",
    danger: "bg-danger text-white hover:brightness-95 dark:text-sidebar",
  };
  return (
    <button
      type="submit"
      {...props}
      disabled={loading || props.disabled}
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 ${variants[variant]} ${props.className || ""}`}
    >
      {loading && <LoaderCircle size={16} className="animate-spin" />}
      {children}
    </button>
  );
}
