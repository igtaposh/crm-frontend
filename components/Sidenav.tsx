import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House } from "lucide-react";
import { navigation } from "@/constraints/navigation";
import { allowed } from "@/constraints/permissions";
import { useAppSelector } from "@/redux/hooks";
import { useDispatch } from "react-redux";
import { mobile } from "@/redux/slices/navigationSlice";
export default function Sidenav() {
  const path = usePathname().split("/")[1],
    auth = useAppSelector((s) => s.auth!),
    nav = useAppSelector((s) => s.navigation),
    dispatch = useDispatch();
  useEffect(() => {
    if (!nav.mobile) return;
    function dismiss(e: KeyboardEvent) {
      if (e.key === "Escape") dispatch(mobile(false));
    }
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [dispatch, nav.mobile]);
  const compact = nav.collapsed && !nav.mobile;
  return (
    <>
      {nav.mobile && (
        <button
          type="button"
          aria-label="Close navigation"
          className="transition duration-200 active:scale-[.98] fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => dispatch(mobile(false))}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 overflow-y-auto border-r-2 border-strong bg-sidebar text-sidebar-text transition-all duration-200 lg:translate-x-0 ${compact ? "w-18 " : "w-62 "}${nav.mobile ? "" : "-translate-x-full invisible lg:visible"}`}
      >
        <div className="flex h-[72px] items-center gap-3 border-b-2 border-strong bg-panel px-4">
          <div className="brand-mark">
            <House size={18} fill="currentColor" />
          </div>
          {!compact && (
            <div>
              <h2 className="brand-title">Uttara CRM</h2>
              <p className="font-mono text-[11px] text-muted">
                Travel operations
              </p>
            </div>
          )}
        </div>
        <nav className="px-3 pt-5 pb-8">
          {navigation.map((group) => {
            const links = group.items.filter((i) => allowed(auth, i.path));
            return links.length ? (
              <section key={group.group} className="mb-5">
                {!compact && (
                  <div className="mx-3 mb-2 text-[10px] font-semibold uppercase tracking-[.16em] text-muted">
                    {group.group}
                  </div>
                )}
                {links.map(({ path: url, title, icon: Icon }) => (
                  <Link
                    key={url}
                    href={`/${url}`}
                    prefetch={false}
                    title={title}
                    aria-label={title}
                    aria-current={path === url ? "page" : undefined}
                    onClick={() => dispatch(mobile(false))}
                    className={`flex items-center gap-3 transition-colors duration-200 py-2.5 px-3 mb-0.5 text-[13px] font-bold border-2 ${path === url ? "bg-sidebar-active border-strong text-accent-ink shadow-sm" : "border-transparent hover:border-line hover:bg-hover"}`}
                  >
                    <Icon size={18} />
                    {!compact && title}
                  </Link>
                ))}
              </section>
            ) : null;
          })}
        </nav>
      </aside>
    </>
  );
}
