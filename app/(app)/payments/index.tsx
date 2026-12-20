"use client";
import ChartTooltip from "@/components/ChartTooltip";
import { useState, useEffect } from "react";
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useSearchParams } from "next/navigation";
import { api, message } from "@/api/base_url";
import { useAppSelector } from "@/redux/hooks";
import { can, canPay } from "@/constraints/permissions";
import { title, money, type Row } from "@/constraints/records";
import Popup from "@/components/Popup";
import Details from "@/components/Details";
import Table from "@/components/Table";
import Filters, { filterRows } from "@/components/Filters";
import Pagination from "@/components/Pagination";
import ErrorMessage from "@/components/Error";
import Skeleton from "@/components/Skeleton";
import PaymentForm from "@/components/PaymentForm";
export default function Payments() {
  const auth = useAppSelector((s) => s.auth!);
  const read = can(auth, "payments", "read");

  const [rows, setRows] = useState<Row[]>([]),
    [loading, setLoading] = useState(read),
    [error, setError] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({}),
    [page, setPage] = useState(1),
    [refresh, reload] = useState(0);
  const filtered = filterRows(rows, filters),
    visible = filtered.slice((page - 1) * 12, page * 12);
  const [balanceId, setBalanceId] = useState("");
  const [summary, setSummary] = useState<Row | null>(null);
  const [summaryError, setSummaryError] = useState("");
  useEffect(() => {
    setSummary(null);
    setSummaryError("");
    if (!balanceId || !read) return;
    const controller = new AbortController();
    api
      .get(`/payment/all/${balanceId}`, { signal: controller.signal })
      .then((r) => setSummary(r.data.data))
      .catch((e) => {
        if (!controller.signal.aborted) setSummaryError(message(e));
      });
    return () => controller.abort();
  }, [balanceId, read]);
  const [pay, setPay] = useState(false);
  const [related, setRelated] = useState<Row>({}),
    [detailError, setDetailError] = useState("");
  useEffect(() => {
    if (!read) return;
    if (refresh) setPage(1);
    const controller = new AbortController();
    async function get_payments() {
      setLoading(true);
      setError("");
      try {
        const { data } = await api.get("/payment/all", {
          signal: controller.signal,
        });
        setRows(data.data);
      } catch (err) {
        if (!controller.signal.aborted) {
          if (
            (err as { response?: { status: number } }).response?.status === 404
          )
            setRows([]);
          else setError(message(err));
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    get_payments();
    return () => controller.abort();
  }, [read, refresh]);
  const record_id = useSearchParams().get("id");
  const selected = read ? rows.find((row) => row.id === record_id) : undefined;
  function open(row: Row) {
    window.history.pushState(null, "", `?id=${row.id}`);
  }
  function closeDetails() {
    window.history.replaceState(null, "", window.location.pathname);
  }

  useEffect(() => {
    if (!selected) return;
    let active = true;
    setRelated({});
    setDetailError("");

    async function load_details() {
      try {
        const result: Row = {};
        result.balance = (
          await api.get(`/payment/all/${selected?.quary_id}`)
        ).data.data;

        if (active) setRelated(result);
      } catch (e) {
        if (active) setDetailError(message(e));
      }
    }
    load_details();
    return () => {
      active = false;
    };
  }, [selected]);

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <h1 className="font-semibold tracking-tight text-2xl md:text-[27px]">
          Payments
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          {canPay(auth) && (
            <button
              type="button"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 bg-primary-hover px-4 py-2.5 text-white hover:brightness-110 dark:bg-primary dark:text-sidebar"
              onClick={() => setPay(true)}
            >
              Record payment
            </button>
          )}
        </div>
      </div>
      <ErrorMessage text={error} />
      {read && record_id && !selected && !loading && !error && (
        <div className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs">
          Record unavailable.{" "}
          <button
            type="button"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 px-2 py-2.5 text-primary hover:bg-canvas"
            onClick={closeDetails}
          >
            Return to list
          </button>
        </div>
      )}
      {read && rows.length > 0 && (
        <section className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs grid grid-cols-1 gap-5">
          <div className="flex flex-wrap items-center gap-3 justify-between">
            <h2 className="text-lg font-semibold tracking-tight">
              Query balances
            </h2>
            <select
              className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
              aria-label="Select a query for balances"
              value={balanceId}
              onChange={(e) => setBalanceId(e.target.value)}
            >
              <option value="">Select a query</option>
              {[...new Map(rows.map((r) => [r.quary_id, r])).values()].map(
                (q) => (
                  <option key={q.quary_id} value={q.quary_id}>
                    {q.quary_no}
                    {q.quary_no_deleted_at
                      ? " (No longer available)"
                      : ""} · {q.client_name}
                    {q.client_name_deleted_at ? " (No longer available)" : ""}
                  </option>
                ),
              )}
            </select>
          </div>
          <ErrorMessage text={summaryError} />
          {balanceId && !summary && !summaryError && <Skeleton />}
          {summary && (
            <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[
                ["Package", "final_amount"],
                ["Received", "total_credited"],
                ["Refunded", "total_refunded"],
                ["Outstanding", "due_amount"],
              ].map(([caption, key]) => (
                <div key={key} className="p-4 rounded-xl bg-soft">
                  <p className="text-muted">{caption}</p>
                  <strong className="font-semibold tracking-tight text-lg">
                    {money(summary[key], summary.currency)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
      {read && rows.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-4">
          {[...new Set(rows.map((r) => r.currency))].map((currency) => {
            const paid = rows.filter(
              (p) => p.currency === currency && p.status === "success",
            );
            const now = new Date();
            const trend = Array.from({ length: 6 }, (_, index) => {
              const start = new Date(
                now.getFullYear(),
                now.getMonth() - 5 + index,
                1,
              );
              const end = new Date(
                start.getFullYear(),
                start.getMonth() + 1,
                1,
              );
              const monthly = paid.filter(
                (p) =>
                  new Date(p.created_at) >= start &&
                  new Date(p.created_at) < end,
              );
              function sum(type: string) {
                return (
                  monthly
                    .filter((p) => p.type === type)
                    .reduce(
                      (total, p) => total + Math.round(Number(p.amount) * 100),
                      0,
                    ) / 100
                );
              }
              return {
                month: start.toLocaleString("en", { month: "short" }),
                Received: sum("credit"),
                Refunded: sum("debit"),
              };
            });
            return (
              <section
                key={currency}
                className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs grid grid-cols-1 gap-5"
              >
                <h3 className="text-[15px] font-semibold tracking-tight">
                  Successful transactions · {currency.toUpperCase()}
                </h3>
                <div className="h-44">
                  <ResponsiveContainer>
                    <BarChart data={trend}>
                      <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "var(--text_secondary)", fontSize: 11 }}
                      />
                      <YAxis hide />
                      <Tooltip content={ChartTooltip} />
                      <Bar
                        dataKey="Received"
                        fill="var(--primary)"
                        radius={[4, 4, 0, 0]}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="Refunded"
                        fill="var(--warning)"
                        radius={[4, 4, 0, 0]}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                {["credit", "debit"].map((type) => (
                  <div
                    className="flex flex-wrap items-center gap-3 justify-between"
                    key={type}
                  >
                    <p className="text-muted">
                      {type === "credit" ? "Received" : "Refunded"}
                    </p>
                    <strong className="font-semibold tracking-tight">
                      {money(
                        paid
                          .filter((p) => p.type === type)
                          .reduce(
                            (sum, p) =>
                              sum + Math.round(Number(p.amount) * 100),
                            0,
                          ) / 100,
                        currency,
                      )}
                    </strong>
                  </div>
                ))}
                <div className="flex flex-wrap items-center gap-3">
                  {[...new Set(paid.map((p) => p.payment_method))].map((m) => (
                    <small className="text-xs text-muted uppercase" key={m}>
                      {m} · {paid.filter((p) => p.payment_method === m).length}
                    </small>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
      {read && (
        <>
          <Filters
            fields={["status", "type", "payment_method", "from", "to"]}
            rows={rows}
            filters={filters}
            change={(f) => {
              setFilters(f);
              setPage(1);
            }}
          />
          {loading ? (
            <Skeleton />
          ) : error ? (
            <button
              type="button"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
              onClick={() => reload((n) => n + 1)}
            >
              Try again
            </button>
          ) : !visible.length ? (
            <div className="min-w-0 rounded-2xl border border-line bg-panel shadow-xs p-10 text-center text-muted">
              No matching records.
            </div>
          ) : (
            <Table
              rows={visible}
              columns={[
                "payment_no",
                "quary_no",
                "client_name",
                "amount",
                "type",
                "payment_method",
                "status",
                "created_at",
                "fulfield_by_name",
              ]}
              open={open}
            />
          )}
          <Pagination page={page} total={filtered.length} change={setPage} />
        </>
      )}
      {selected && (
        <Popup drawer title={title(selected)} close={() => closeDetails()}>
          <div className="grid min-w-0 grid-cols-1 gap-5">
            <Details row={selected} />
            <ErrorMessage text={detailError} />
            {related.balance && (
              <>
                <h3 className="text-[15px] font-semibold tracking-tight">
                  Current payment summary
                </h3>
                <Details row={related.balance} />
              </>
            )}
          </div>
        </Popup>
      )}
      {pay && (
        <PaymentForm
          query={selected || undefined}
          close={() => setPay(false)}
          success={() => {
            setPay(false);
            setBalanceId("");
            closeDetails();
            reload((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}
