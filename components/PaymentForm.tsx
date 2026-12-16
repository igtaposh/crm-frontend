import { useEffect, useState, useRef } from "react";
import { api, message } from "@/api/base_url";
import { toast } from "@/redux/provider";
import { useAppSelector } from "@/redux/hooks";
import { can } from "@/constraints/permissions";
import { money, type Row } from "@/constraints/records";
import Popup from "./Popup";
import Button from "./Button";
import ErrorMessage from "./Error";
export default function PaymentForm({
  query,
  close,
  success,
}: {
  query?: Row;
  close: () => void;
  success: () => void;
}) {
  const auth = useAppSelector((s) => s.auth!);
  const [queries, setQueries] = useState<Row[]>([]),
    [id, setId] = useState(query?.id || ""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [balance, setBalance] = useState<Row | null>(null);
  const locked = useRef(false);
  const read = can(auth, "quaries", "read");
  useEffect(() => {
    if (!query && read)
      api
        .get("/quary/all")
        .then((r) => setQueries(r.data.data.quaries))
        .catch((e) => setError(message(e)));
  }, [query, read]);
  useEffect(() => {
    let active = true;
    setBalance(null);
    setError("");
    if (id && can(auth, "payments", "read") && /^[a-f0-9-]{36}$/i.test(id))
      api
        .get(`/payment/all/${id}`)
        .then((r) => {
          if (active) setBalance(r.data.data);
        })
        .catch((e) => {
          if (active) setError(message(e));
        });
    return () => {
      active = false;
    };
  }, [auth, id]);
  async function record_payment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    const form = new FormData(e.currentTarget);
    const body = {
      payment_method: form.get("payment_method"),
      payment_status: form.get("payment_status"),
      amount: Number(form.get("amount")),
      notes: form.get("notes"),
    };
    try {
      // Persist only a fingerprint and UUID so the same retry survives a page reload.
      const bytes = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify([auth.user.id, id, body])),
      );
      const key = `payment-${Array.from(new Uint8Array(bytes)).join("-")}`;
      const idempotency_key =
        sessionStorage.getItem(key) || crypto.randomUUID();
      sessionStorage.setItem(key, idempotency_key);
      await api.patch(`/payment/create/${id}`, { ...body, idempotency_key });
      sessionStorage.removeItem(key);
      toast("Payment recorded");
      success();
    } catch (err) {
      setError(message(err));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <Popup
      title="Record payment"
      close={() => {
        if (!busy) close();
      }}
    >
      <form
        className="grid min-w-0 grid-cols-1 gap-5"
        onSubmit={record_payment}
      >
        <fieldset className="grid min-w-0 grid-cols-1 gap-5" disabled={busy}>
          {query ? (
            <strong className="font-semibold tracking-tight">
              {query.quary_no} · {query.client_name}
            </strong>
          ) : read ? (
            <label className="min-w-0 text-[13px] font-medium grid content-start gap-1.5">
              Query
              <select
                className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                value={id}
                onChange={(e) => setId(e.target.value)}
                required
              >
                <option value="">Select query</option>
                {queries.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.quary_no} · {q.client_name} · {q.currency}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="min-w-0 text-[13px] font-medium grid content-start gap-1.5">
              Query ID
              <input
                className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                required
                pattern="[a-fA-F0-9\-]{36}"
                value={id}
                onChange={(e) => setId(e.target.value)}
              />
            </label>
          )}
          {balance && (
            <div className="bg-soft p-4 rounded-lg">
              <p className="text-muted">
                Package · {money(balance.final_amount, balance.currency)}
              </p>
              <strong className="font-semibold tracking-tight">
                Outstanding · {money(balance.due_amount, balance.currency)}
              </strong>
            </div>
          )}
          <label className="min-w-0 text-[13px] font-medium grid content-start gap-1.5">
            Transaction
            <select
              className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
              name="payment_status"
              required
            >
              <option value="">Select transaction</option>
              <option value="partial">Partial credit</option>
              <option value="paid">Full settlement</option>
              <option value="completed">Completed settlement</option>
              <option value="refunded">Refund · debit</option>
            </select>
          </label>
          <label className="min-w-0 text-[13px] font-medium grid content-start gap-1.5">
            Amount
            <input
              className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
              name="amount"
              type="number"
              step=".01"
              min=".01"
              required
            />
          </label>
          <label className="min-w-0 text-[13px] font-medium grid content-start gap-1.5">
            Method
            <select
              className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
              required
              name="payment_method"
            >
              <option value="">Select method</option>
              {["cash", "upi", "neft", "rtgs", "cheque", "gateway"].map((m) => (
                <option key={m} value={m}>
                  {m.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0 text-[13px] font-medium grid content-start gap-1.5">
            Notes
            <textarea
              className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
              name="notes"
            />
          </label>
        </fieldset>
        <p className="text-muted">
          Transactions are permanent. Credits may send documents to the client.
        </p>
        <ErrorMessage text={error} />
        <Button loading={busy}>Record payment</Button>
      </form>
    </Popup>
  );
}
