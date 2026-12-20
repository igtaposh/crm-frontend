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
    primary: "btn-primary",
    secondary: "bg-soft hover:bg-hover",
    outline: "bg-panel hover:bg-hover",
    ghost: "border-line shadow-none hover:border-strong hover:bg-hover",
    danger: "border-danger text-danger hover:bg-danger hover:text-white",
  };
  return (
    <button
      type="submit"
      {...props}
      disabled={loading || props.disabled}
      className={`btn ${variants[variant]} ${props.className || ""}`}
    >
      {loading && <LoaderCircle size={16} className="animate-spin" />}
      {children}
    </button>
  );
}
