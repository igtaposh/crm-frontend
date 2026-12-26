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
import { can } from "@/constraints/permissions";
import { title, money, type Row } from "@/constraints/records";
import Popup from "@/components/Popup";
import { PreviewFields } from "@/components/PreviewFields";
import Table from "@/components/Table";
import Filters, { filterRows } from "@/components/Filters";
import Pagination from "@/components/Pagination";
import ErrorMessage from "@/components/Error";
import Skeleton from "@/components/Skeleton";

function formatDateTime(value: unknown) {
  if (!value) return "—";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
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
  const tableRows = visible.map((row) => ({
    ...row,
    created_at: formatDateTime(row.created_at),
  }));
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

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <h1 className="font-semibold tracking-tight text-2xl md:text-[27px]">
          Payments
        </h1>
      </div>
      <ErrorMessage text={error} />
      {read && record_id && !selected && !loading && !error && (
        <div className="min-w-0 panel p-5 shadow-xs">
          Record unavailable.{" "}
          <button
            type="button"
            className="btn border-line shadow-none hover:bg-hover"
            onClick={closeDetails}
          >
            Return to list
          </button>
        </div>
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
                className="min-w-0 panel p-5 shadow-xs grid grid-cols-1 gap-5"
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
              className="btn bg-panel hover:bg-hover"
              onClick={() => reload((n) => n + 1)}
            >
              Try again
            </button>
          ) : !visible.length ? (
            <div className="min-w-0 panel p-10 text-center text-muted">
              No matching records.
            </div>
          ) : (
            <Table
              rows={tableRows}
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
            <PreviewFields
              row={selected}
              fields={[
                "client_type",
                "client_name",
                "payment_method",
                "amount",
                "currency",
                "created_at",
                "status",
                "fulfield_by_name",
              ]}
              labels={{ client_name: "Name" }}
              renderValue={(key, value) => {
                if (key === "currency" && value)
                  return String(value).toUpperCase();
                if (key === "payment_method" && value)
                  return String(value).toUpperCase();
                if (key === "amount")
                  return money(value, selected.currency || "INR");
                if (key === "created_at") return formatDateTime(value);
                return undefined;
              }}
            />
          </div>
        </Popup>
      )}
    </div>
  );
}
