import type { Session } from "@/redux/slices/authSlice";
import { permission } from "node:process";
export function can(auth: Session, module: string, action: string) {
  return auth.permissions.some(
    (p) => p.module === module && p.action === action,
  );
}
export function allowed(auth: Session, path: string) {
  if (["dashboard", "settings"].includes(path)) return true;
  if (path === "payments") return can(auth, "payments", "read") || canPay(auth);
  if (path === "invoices") return can(auth, "invoices", "read");
  const names: Record<string, string> = {
    queries: "quaries",
    itineraries: "quaries",
    accommodations: "hotels",
    vendors: "hotels",
    operators: "transports",
    permissions: "permissions",
  };
  const module = names[path] || path;
  return (
    can(auth, module, "read") ||
    can(auth, module, "create") ||
    can(auth, module, "update")
  );
}
export function canPay(auth: Session) {
  return can(auth, "payments", "create") && can(auth, "quaries", "update");
}
