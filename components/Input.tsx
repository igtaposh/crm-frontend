import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
export default function Input({
  label,
  type,
  icon,
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  icon?: React.ReactNode;
  error?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <label className="min-w-0 text-[13px] font-medium grid content-start gap-1.5">
      {label}
      {props.required ? " *" : ""}
      <span className="relative flex items-center">
        {icon && <span className="absolute left-3 text-muted">{icon}</span>}
        <input
          {...props}
          className={`w-full min-w-0 rounded-lg border border-line bg-panel py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60 read-only:bg-soft read-only:text-muted ${icon ? "pl-10" : "pl-3"} ${type === "password" ? "pr-11" : "pr-3"}`}
          type={show ? "text" : type}
        />
        {type === "password" && (
          <button
            type="button"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 p-2 text-muted hover:bg-canvas hover:text-primary absolute right-1"
            aria-label={show ? "Hide password" : "Show password"}
            onClick={() => setShow(!show)}
          >
            {show ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        )}
      </span>
      {error && <small className="text-xs text-danger">{error}</small>}
    </label>
  );
}
