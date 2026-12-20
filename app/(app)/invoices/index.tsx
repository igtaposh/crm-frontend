"use client";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { api, message } from "@/api/base_url";
import { useAppSelector } from "@/redux/hooks";
import { can } from "@/constraints/permissions";
import { money, display, title, type Row } from "@/constraints/records";
import RecordValue from "@/components/RecordValue";
import Popup from "@/components/Popup";
import Details from "@/components/Details";
import Table from "@/components/Table";
import Filters, { filterRows } from "@/components/Filters";
import Pagination from "@/components/Pagination";
import ErrorMessage from "@/components/Error";
import Skeleton from "@/components/Skeleton";
export default function Invoices() {
  const auth = useAppSelector((s) => s.auth!);
  const read = can(auth, "invoices", "read");

  const [rows, setRows] = useState<Row[]>([]),
    [loading, setLoading] = useState(read),
    [error, setError] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({}),
    [page, setPage] = useState(1),
    [refresh, reload] = useState(0);
  const filtered = filterRows(rows, filters),
    visible = filtered.slice((page - 1) * 12, page * 12);
  const [related, setRelated] = useState<Row>({}),
    [detailError, setDetailError] = useState("");
  useEffect(() => {
    if (!read) return;
    if (refresh) setPage(1);
    const controller = new AbortController();
    async function get_invoices() {
      setLoading(true);
      setError("");
      try {
        const { data } = await api.get("/invoice/all", {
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
    get_invoices();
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
    const id = selected.id;
    async function load_details() {
      try {
        const result: Row = {};
        result.invoice = (await api.get(`/invoice/me/${id}`)).data.data;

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
          Invoices
        </h1>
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
      {read && (
        <>
          <Filters
            fields={["payment_method", "from", "to"]}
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
                "due_amount",
                "payment_method",
                "created_at",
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
            <section className="min-w-0 rounded-2xl border border-line p-5 shadow-xs grid grid-cols-1 gap-5 bg-soft">
              <div className="flex flex-wrap items-center gap-3 justify-between">
                <h2 className="text-lg font-semibold tracking-tight">
                  Payment invoice
                </h2>
                <small className="text-xs text-muted">
                  {display(selected.created_at)}
                </small>
              </div>
              <div>
                <p className="text-muted">Client</p>
                <h2 className="text-lg font-semibold tracking-tight">
                  <RecordValue row={selected} field="client_name" />
                </h2>
                <p className="text-muted">
                  Query · <RecordValue row={selected} field="quary_no" />
                </p>
              </div>
              <div className="border-line flex flex-wrap items-center gap-3 justify-between border-t pt-4">
                <span>Received by {selected.payment_method}</span>
                <strong className="font-semibold tracking-tight text-xl text-primary">
                  {money(selected.amount, selected.currency)}
                </strong>
              </div>
              <div className="flex flex-wrap items-center gap-3 justify-between">
                <span>Outstanding at issue</span>
                <strong className="font-semibold tracking-tight">
                  {money(selected.due_amount, selected.currency)}
                </strong>
              </div>
              <small className="text-xs text-muted">
                Recorded by{" "}
                <RecordValue row={selected} field="fulfield_by_name" /> ·{" "}
                {selected.branch_name}
              </small>
            </section>
            <ErrorMessage text={detailError} />
            {related.invoice && (
              <>
                <h3 className="text-[15px] font-semibold tracking-tight">
                  Billed to
                </h3>
                <Details row={related.invoice.client || {}} />
                <h3 className="text-[15px] font-semibold tracking-tight">
                  Issued by
                </h3>
                <Details row={related.invoice.organization || {}} />
              </>
            )}
          </div>
        </Popup>
      )}
    </div>
  );
}
