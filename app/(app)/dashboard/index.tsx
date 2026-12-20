"use client";
import ChartTooltip from "@/components/ChartTooltip";
import { useEffect, useState } from "react";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  ArrowUpRight,
  MessagesSquare,
  CalendarCheck,
  Map as MapIcon,
  Users,
  ContactRound,
  Network,
  ReceiptText,
  Wallet,
  MapPin,
} from "lucide-react";
import Link from "next/link";
import { api, message } from "@/api/base_url";
import { useAppSelector } from "@/redux/hooks";
import { can } from "@/constraints/permissions";
import { display, title, money, type Row } from "@/constraints/records";
import Skeleton from "@/components/Skeleton";
import ErrorMessage from "@/components/Error";
import StatusBadge from "@/components/StatusBadge";
const modules = [
  {
    path: "queries",
    api: "quary",
    permission: "quaries",
    label: "Queries",
    icon: MessagesSquare,
  },
  {
    path: "itineraries",
    api: "itinerary",
    permission: "itineraries",
    label: "Itineraries",
    icon: MapIcon,
  },
  {
    path: "clients",
    api: "client",
    permission: "clients",
    label: "Clients",
    icon: ContactRound,
  },
  {
    path: "invoices",
    api: "invoice",
    permission: "invoices",
    label: "Invoices",
    icon: ReceiptText,
  },
  {
    path: "branches",
    api: "branch",
    permission: "branches",
    label: "Branches",
    icon: Network,
  },
  {
    path: "users",
    api: "user",
    permission: "users",
    label: "Users",
    icon: Users,
  },
  {
    path: "payments",
    api: "payment",
    permission: "payments",
    label: "Payments",
    icon: Wallet,
  },
  {
    path: "destinations",
    api: "destination",
    permission: "destinations",
    label: "Destinations",
    icon: MapPin,
  },
];
const colors = [
  "var(--primary)",
  "var(--info)",
  "var(--warning)",
  "var(--error)",
  "var(--secondary)",
];
const iconColors = [
  "bg-primary/10 text-primary",
  "bg-info/10 text-info",
  "bg-warning/10 text-warning",
];
const legendColors = [
  "bg-primary",
  "bg-info",
  "bg-warning",
  "bg-danger",
  "bg-secondary",
];
export default function Dashboard() {
  const auth = useAppSelector((s) => s.auth!);
  const [data, setData] = useState<Record<string, Row[]>>({}),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [months, setMonths] = useState(6);
  useEffect(() => {
    let active = true;
    async function load_dashboard() {
      const output: Record<string, Row[]> = {};
      const errors: string[] = [];
      await Promise.all(
        modules.map(async (item) => {
          if (!can(auth, item.permission, "read")) return;
          try {
            const result = (await api.get(`/${item.api}/all`)).data.data;
            if (item.path === "queries") {
              output.queries = result.quaries;
              output.links = result.destinations;
            } else output[item.path] = result;
          } catch (err) {
            if (
              (err as { response?: { status: number } }).response?.status ===
              404
            )
              output[item.path] = [];
            else errors.push(`${item.label} · ${message(err)}`);
          }
        }),
      );
      if (active) {
        setData(output);
        setError(errors.join(" "));
        setLoading(false);
      }
    }
    load_dashboard();
    return () => {
      active = false;
    };
  }, [auth]);
  if (loading) return <Skeleton />;
  const queries = data.queries || [],
    now = new Date();
  const stats = modules
    .filter(
      (item) =>
        data[item.path] &&
        (item.path !== "destinations" || !data.queries) &&
        !(
          item.path === "payments" &&
          data.payments.some(
            (p) => p.type === "credit" && p.status === "success",
          )
        ),
    )
    .map((item) => ({ ...item, value: String(data[item.path].length) }));
  if (data.queries)
    stats.splice(1, 0, {
      ...modules[0],
      label: "Confirmed queries",
      value: String(queries.filter((q) => q.status === "confirmed").length),
      icon: CalendarCheck,
    });
  const credits = (data.payments || []).filter(
    (p) => p.type === "credit" && p.status === "success",
  );
  for (const currency of new Set(credits.map((p) => p.currency.toUpperCase())))
    stats.splice(2, 0, {
      ...modules.find((item) => item.path === "payments")!,
      label: `Received · ${currency}`,
      value: money(
        credits
          .filter((p) => p.currency.toUpperCase() === currency)
          .reduce((sum, p) => sum + Math.round(Number(p.amount) * 100), 0) /
          100,
        currency,
      ),
    });
  const trend = Array.from({ length: months }, (_, i) => {
    const start = new Date(
        now.getFullYear(),
        now.getMonth() - months + i + 1,
        1,
      ),
      end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    const batch = queries.filter(
      (q) => new Date(q.created_at) >= start && new Date(q.created_at) < end,
    );
    return {
      month: start.toLocaleString("en", { month: "short" }),
      Queries: batch.length,
      Confirmed: batch.filter((q) => q.status === "confirmed").length,
    };
  });
  const distribution = [...new Set(queries.map((q) => q.payment_status))].map(
    (name) => ({
      name: name || "Unspecified",
      value: queries.filter((q) => q.payment_status === name).length,
    }),
  );
  const links = data.links || [];
  const top = [...new Set(links.map((l) => l.destination_id))]
    .map((id) => ({
      id,
      title: links.find((l) => l.destination_id === id)?.title,
      count: links.filter((l) => l.destination_id === id).length,
      image: data.destinations?.find((d) => d.id === id)?.cover_image_link,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const recent = modules
    .flatMap((m) =>
      (data[m.path] || [])
        .filter((r) => r.created_at)
        .map((r) => ({ row: r, item: m })),
    )
    .sort((a, b) => Date.parse(b.row.created_at) - Date.parse(a.row.created_at))
    .slice(0, 6);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div>
          <h1 className="font-semibold tracking-tight text-2xl md:text-[27px]">
            Welcome back, {auth.user.name?.split(" ")[0] || auth.user.email}
          </h1>
          <p className="text-muted">
            Here’s an overview of{" "}
            {auth.organization?.name || "your organization"}.
          </p>
        </div>
        <span className="min-w-0 rounded-2xl border border-line bg-panel shadow-xs py-2 px-4 text-muted text-sm">
          {now.toLocaleDateString("en-GB", {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </span>
      </div>
      <ErrorMessage text={error} />
      {!stats.length && (
        <div className="min-w-0 rounded-2xl border border-line bg-panel shadow-xs p-10 text-center text-muted">
          No reporting data available. Open an authorized page from the sidebar
          to get started.
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ icon: Icon, label, value, path }, i) => (
          <Link
            href={`/${path}`}
            key={label}
            className="transition duration-200 min-w-0 rounded-2xl border border-line bg-panel p-5 hover:-translate-y-0.5 hover:shadow-md flex gap-4 items-center"
          >
            <div className={`rounded-xl p-3 ${iconColors[i % 3]}`}>
              <Icon size={22} />
            </div>
            <div className="min-w-0">
              <p className="text-muted text-xs font-medium">{label}</p>
              <strong className="font-semibold tracking-tight text-xl break-words">
                {value}
              </strong>
            </div>
            <ArrowUpRight className="ml-auto text-muted" size={15} />
          </Link>
        ))}
      </div>
      {data.queries && (
        <div className="grid gap-5 xl:grid-cols-[2fr_1fr]">
          <section className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs">
            <div className="flex flex-wrap items-center gap-3 justify-between">
              <h2 className="text-lg font-semibold tracking-tight">
                Query overview
              </h2>
              <select
                className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                aria-label="Chart period"
                value={months}
                onChange={(e) => setMonths(Number(e.target.value))}
              >
                {[3, 6, 12].map((n) => (
                  <option key={n} value={n}>
                    Last {n} months
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-3 mb-6 text-xs">
              <span className="text-primary">● Queries</span>
              <span className="text-info">● Currently confirmed</span>
            </div>
            {queries.length ? (
              <div className="h-60">
                <ResponsiveContainer>
                  <AreaChart data={trend} margin={{ left: -22, right: 10 }}>
                    <defs>
                      <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="0%"
                          stopColor="var(--primary)"
                          stopOpacity=".24"
                        />
                        <stop
                          offset="100%"
                          stopColor="var(--primary)"
                          stopOpacity="0"
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      stroke="var(--border)"
                      vertical={false}
                      strokeDasharray="4 4"
                    />
                    <XAxis
                      dataKey="month"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "var(--text_secondary)", fontSize: 12 }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "var(--text_secondary)", fontSize: 12 }}
                    />
                    <Tooltip content={ChartTooltip} />
                    <Area
                      dataKey="Queries"
                      stroke="var(--primary)"
                      strokeWidth={3}
                      fill="url(#fill)"
                      type="monotone"
                      isAnimationActive={false}
                    />
                    <Area
                      dataKey="Confirmed"
                      stroke="var(--info)"
                      strokeWidth={2}
                      fill="none"
                      type="monotone"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-muted p-10 text-center">No queries yet.</p>
            )}
          </section>
          <section className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs">
            <h2 className="text-lg font-semibold tracking-tight">
              Query payment status
            </h2>
            {distribution.length ? (
              <>
                <div className="h-52">
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={distribution}
                        dataKey="value"
                        innerRadius="64%"
                        outerRadius="86%"
                        stroke="var(--surface)"
                        paddingAngle={3}
                        isAnimationActive={false}
                      >
                        {distribution.map((d, i) => (
                          <Cell key={d.name} fill={colors[i % 5]} />
                        ))}
                      </Pie>
                      <Tooltip content={ChartTooltip} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                {distribution.map((d, i) => (
                  <div
                    className="flex flex-wrap items-center gap-3 capitalize my-1"
                    key={d.name}
                  >
                    <span
                      className={`size-2 rounded-full ${legendColors[i % 5]}`}
                    />
                    {d.name}
                    <strong className="font-semibold tracking-tight ml-auto">
                      {d.value}
                    </strong>
                  </div>
                ))}
              </>
            ) : (
              <p className="text-muted p-10 text-center">
                No payment statuses yet.
              </p>
            )}
          </section>
        </div>
      )}
      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <section className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs">
          <h2 className="text-lg font-semibold tracking-tight">
            Recent records
          </h2>
          {recent.map(({ row, item }) => (
            <Link
              key={row.id}
              className="transition-colors duration-200 border-line flex gap-3 items-center border-b last:border-0 py-3 hover:text-primary"
              href={`/${item.path}?id=${row.id}`}
            >
              <item.icon size={18} className="text-primary" />
              <div className="min-w-0 mr-auto">
                <h3 className="text-[15px] font-semibold tracking-tight truncate">
                  {row.client_name || title(row)}
                </h3>
                <small className="text-xs text-muted">
                  {item.label} · {display(row.created_at)}
                </small>
              </div>
              {row.status ? (
                <StatusBadge status={row.status} />
              ) : (
                <strong className="font-semibold tracking-tight">
                  {money(row.amount, row.currency)}
                </strong>
              )}
            </Link>
          ))}
          {!recent.length && (
            <p className="text-muted p-10 text-center">No recent records.</p>
          )}
        </section>
        {data.queries && (
          <section className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs">
            <h2 className="text-lg font-semibold tracking-tight">
              Top destinations
            </h2>
            <p className="text-muted mb-4">By number of queries</p>
            {top.map((d) => (
              <div className="flex items-center gap-3 mb-4" key={d.id}>
                {d.image ? (
                  <img
                    onError={(e) => {
                      if (!e.currentTarget.src.endsWith("/summit.jpg"))
                        e.currentTarget.src = "/summit.jpg";
                    }}
                    src={d.image}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="size-12 rounded-lg object-cover"
                  />
                ) : (
                  <MapPin className="text-primary" />
                )}
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-3 justify-between">
                    <strong className="font-semibold tracking-tight">
                      {d.title}
                    </strong>
                    {d.count}
                  </div>
                  <progress
                    aria-label={d.title}
                    value={d.count}
                    max={top[0].count}
                    className="mt-2 block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-canvas accent-primary [&::-webkit-progress-bar]:bg-canvas [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary"
                  />
                </div>
              </div>
            ))}
            {!top.length && (
              <p className="text-muted p-10 text-center">
                No destinations linked yet.
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
