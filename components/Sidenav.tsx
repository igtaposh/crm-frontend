import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MountainSnow } from "lucide-react";
import { navigation } from "@/constraints/navigation";
import { allowed } from "@/constraints/permissions";
import { useAppSelector } from "@/redux/hooks";
import { useDispatch } from "react-redux";
import { mobile } from "@/redux/slices/navigationSlice";
export default function Sidenav() {
  const path = usePathname(),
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
        className={`fixed inset-y-0 left-0 z-40 overflow-y-auto bg-sidebar text-sidebar-text transition-all duration-200 lg:translate-x-0 ${compact ? "w-18 " : "w-62 "}${nav.mobile ? "" : "-translate-x-full invisible lg:visible"}`}
      >
        <div className="relative flex gap-3 items-center h-24 px-4 isolate bg-[url('/summit.jpg')] bg-cover bg-center">
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-linear-to-b from-sidebar/60 to-sidebar"
          />
          <div className="rounded-xl grid place-items-center size-10 shrink-0 bg-white/15 text-white">
            <MountainSnow size={26} />
          </div>
          {!compact && (
            <div className="min-w-0">
              <h2 className="text-lg font-semibold tracking-tight truncate text-white">
                {auth.organization?.name || "Atlas"}
              </h2>
              <span className="text-[10px] uppercase tracking-[.19em]">
                Uttara CRM
              </span>
            </div>
          )}
        </div>
        <nav className="px-3 pb-8">
          {navigation.map((group) => {
            const links = group.items.filter((i) => allowed(auth, i.path));
            return links.length ? (
              <section key={group.group} className="mb-5">
                {!compact && (
                  <div className="mx-3 mb-2 text-[10px] font-semibold uppercase tracking-[.16em] text-slate-400">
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
                    aria-current={path === `/${url}` ? "page" : undefined}
                    onClick={() => dispatch(mobile(false))}
                    className={`flex items-center gap-3 transition-colors duration-200 py-2.5 px-3 mb-0.5 text-[13px] font-medium rounded-lg ${path === `/${url}` ? "bg-sidebar-active text-white" : "hover:bg-white/10"}`}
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
