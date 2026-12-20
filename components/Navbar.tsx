import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import {
  PanelLeft,
  Search,
  Moon,
  Sun,
  Bell,
  ChevronDown,
  LogOut,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppSelector } from "@/redux/hooks";
import { collapse, mobile } from "@/redux/slices/navigationSlice";
import { setDark } from "@/redux/slices/themeSlice";
import { pages } from "@/constraints/navigation";
import type { Row } from "@/constraints/records";
import { allowed, can } from "@/constraints/permissions";
import { api, message } from "@/api/base_url";
import { toast } from "@/redux/provider";
export default function Navbar() {
  const dispatch = useDispatch(),
    path = usePathname(),
    ref = useRef<HTMLElement>(null);
  const auth = useAppSelector((s) => s.auth),
    theme = useAppSelector((s) => s.theme),
    navigation = useAppSelector((s) => s.navigation),
    [menu, setMenu] = useState(""),
    [search, setSearch] = useState(""),
    [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim().toLowerCase()), 220);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    function dismiss(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setMenu("");
    }
    function closeOnEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setMenu("");
    }
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);
  const [matches, setMatches] = useState<Row[]>([]);
  const [searchError, setSearchError] = useState("");
  useEffect(() => {
    setMatches([]);
    setSearchError("");
    if (!auth || term.length < 2 || menu !== "search") return;
    const controller = new AbortController();
    async function search_records() {
      try {
        const config = { params: { search: term }, signal: controller.signal };
        const [clients, destinations] = await Promise.all([
          auth && can(auth, "clients", "read")
            ? api.get("/client/all/search", config)
            : null,
          auth && can(auth, "destinations", "read")
            ? api.get("/destination/all", config)
            : null,
        ]);
        if (!controller.signal.aborted)
          setMatches([
            ...(clients?.data.data || [])
              .slice(0, 5)
              .map((r: Row) => ({ id: r.id, name: r.name, page: "clients" })),
            ...(destinations?.data.data || []).slice(0, 5).map((r: Row) => ({
              id: r.id,
              name: r.title,
              page: "destinations",
            })),
          ]);
      } catch (e) {
        if (!controller.signal.aborted) setSearchError(message(e));
      }
    }
    search_records();
    return () => controller.abort();
  }, [auth, term, menu]);
  if (!auth) return null;
  const { user } = auth,
    name = user.name || user.email;
  const results = pages.filter(
    (i) => allowed(auth, i.path) && i.title.toLowerCase().includes(term),
  );
  async function logout() {
    try {
      await api.get("/user/logout");
      location.replace("/login");
    } catch (e) {
      toast(message(e));
    }
  }
  return (
    <header
      ref={ref}
      className="border-line sticky top-0 z-20 flex h-[72px] items-center gap-1 md:gap-4 border-b bg-panel px-3 md:px-6"
    >
      <button
        type="button"
        aria-label="Toggle sidebar"
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 p-2 text-muted hover:bg-canvas hover:text-primary"
        onClick={() =>
          dispatch(
            innerWidth < 1024 ? mobile(true) : collapse(!navigation.collapsed),
          )
        }
      >
        <PanelLeft size={20} />
      </button>
      <strong className="font-semibold tracking-tight text-base truncate mr-auto">
        {pages.find((i) => i.path === path.split("/")[1])?.title}
      </strong>
      <button
        type="button"
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 p-2 text-muted hover:bg-canvas hover:text-primary md:hidden"
        aria-label="Search pages"
        onClick={() => setMenu("search")}
      >
        <Search size={18} />
      </button>
      <div
        className={`${menu === "search" ? "absolute top-full inset-x-3 md:inset-auto " : "hidden "}md:block md:relative md:w-64`}
      >
        <Search size={16} className="absolute left-3 top-3 text-muted" />
        <input
          className="min-w-0 max-w-full rounded-lg border border-line pr-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60 bg-soft pl-10 w-full"
          placeholder="Search workspace…"
          maxLength={255}
          value={search}
          onFocus={() => setMenu("search")}
          onChange={(e) => {
            setSearch(e.target.value);
            setMenu("search");
          }}
        />
        {menu === "search" && (
          <div className="absolute top-full w-full min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xl max-h-72 overflow-auto">
            {results.map((i) => (
              <Link
                key={i.path}
                className="transition-colors duration-200 block py-2 hover:text-primary"
                onClick={() => {
                  setMenu("");
                  setSearch("");
                }}
                href={`/${i.path}`}
              >
                {i.title}
              </Link>
            ))}
            {matches.map((r) => (
              <Link
                key={r.id}
                className="transition-colors duration-200 block py-2 hover:text-primary"
                href={`/${r.page}?id=${r.id}`}
                onClick={() => {
                  setMenu("");
                  setSearch("");
                }}
              >
                {r.name}
                <small className="text-xs text-muted block capitalize">
                  {r.page}
                </small>
              </Link>
            ))}
            {searchError ||
              (!results.length && !matches.length && "No matches")}
          </div>
        )}
      </div>
      <button
        type="button"
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 p-2 text-muted hover:bg-canvas hover:text-primary"
        aria-label="Switch theme"
        onClick={() => dispatch(setDark(!theme.dark))}
      >
        {theme.dark ? <Sun size={19} /> : <Moon size={19} />}
      </button>
      <button
        type="button"
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 p-2 text-muted hover:bg-canvas hover:text-primary"
        aria-label="Notifications"
        onClick={() => setMenu(menu === "bell" ? "" : "bell")}
      >
        <Bell size={19} />
      </button>
      <button
        type="button"
        aria-label="Profile"
        className="transition duration-200 active:scale-[.98] flex items-center gap-3 md:pl-4 md:border-l"
        onClick={() => setMenu(menu === "profile" ? "" : "profile")}
      >
        <strong className="font-semibold tracking-tight size-9 rounded-full grid place-items-center bg-primary/10 text-primary">
          {name.slice(0, 2).toUpperCase()}
        </strong>
        <div className="hidden md:grid text-left">
          <strong className="font-semibold tracking-tight max-w-36 truncate">
            {name}
          </strong>
          <small className="text-xs text-muted capitalize">
            {user.designation || user.role || "Organization user"}
          </small>
        </div>
        <ChevronDown size={15} />
      </button>
      {menu && menu !== "search" && (
        <div className="motion-safe:animate-appear absolute top-[65px] right-4 min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-lg w-60 grid gap-3">
          {menu === "bell" ? (
            <p className="text-muted">
              There’s no notification feed connected.
            </p>
          ) : (
            <>
              <Link
                className="transition-colors duration-200"
                href="/settings"
                onClick={() => setMenu("")}
              >
                Profile & settings
              </Link>
              <Link
                className="transition-colors duration-200"
                href="/settings#security"
                onClick={() => setMenu("")}
              >
                Change password
              </Link>
              <button
                type="button"
                className="transition duration-200 active:scale-[.98] flex flex-wrap items-center gap-3 text-danger"
                onClick={logout}
              >
                <LogOut size={16} /> Sign out
              </button>
            </>
          )}
        </div>
      )}
    </header>
  );
}
