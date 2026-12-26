"use client";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { api, message } from "@/api/base_url";
import { useAppSelector } from "@/redux/hooks";
import { toast } from "@/redux/provider";
import { can } from "@/constraints/permissions";
import { title, type Row } from "@/constraints/records";
import Popup from "@/components/Popup";
import RecordForm, { type Field } from "@/components/RecordForm";
import { PreviewActions, PreviewFields } from "@/components/PreviewFields";
import Button from "@/components/Button";
import Table from "@/components/Table";
import Filters, { filterRows } from "@/components/Filters";
import Pagination from "@/components/Pagination";
import ErrorMessage from "@/components/Error";
import Skeleton from "@/components/Skeleton";
import DeleteRecord from "@/components/DeleteRecord";
const detailFields: Field[] = [
  { name: "branch_name", required: true },
  { name: "email", type: "email" },
  { name: "phone" },
  { name: "address", type: "textarea" },
  { name: "city", required: true },
  { name: "state", required: true },
  { name: "country" },
  { name: "gstin" },
  { name: "is_head_office", required: true, type: "boolean" },
];

const forms: Record<string, Field[]> = {
  "Create branch": detailFields,
  "Edit details": detailFields,
  "Change status": [
    { name: "status", required: true, choices: ["active", "inactive"] },
  ],
};
export default function Branches() {
  const auth = useAppSelector((s) => s.auth!);
  const read = can(auth, "branches", "read");
  const create = can(auth, "branches", "create");
  const update = can(auth, "branches", "update");

  const [rows, setRows] = useState<Row[]>([]),
    [loading, setLoading] = useState(read),
    [error, setError] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({}),
    [page, setPage] = useState(1),
    [refresh, reload] = useState(0);
  const filtered = filterRows(rows, filters),
    visible = filtered.slice((page - 1) * 12, page * 12);

  const [action, setAction] = useState(""),
    [initial, setInitial] = useState<Row>({}),
    [makingHeadOffice, setMakingHeadOffice] = useState(false);
  useEffect(() => {
    if (!read) return;
    if (refresh) setPage(1);
    const controller = new AbortController();
    async function get_branches() {
      setLoading(true);
      setError("");
      try {
        const { data } = await api.get("/branch/all", {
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
    get_branches();
    return () => controller.abort();
  }, [read, refresh]);
  function edit(mode: string, row: Row = {}) {
    setInitial(row);
    setAction(mode);
  }
  async function save_branches(body: Row) {
    if (action === "Create branch") await api.post("/branch/create", body);
    if (action === "Edit details")
      await api.patch(`/branch/update/${initial.id}`, body);
    if (action === "Change status")
      await api.patch(`/branch/update/status/${initial.id}`, body);
    setAction("");
    closeDetails();
    toast("Changes saved");
    reload((n) => n + 1);
  }
  async function makeHeadOffice(branch: Row) {
    setMakingHeadOffice(true);
    setError("");
    try {
      await api.patch(`/branch/update/${branch.id}`, { is_head_office: true });
      toast("Branch set as head office");
      reload((n) => n + 1);
    } catch (err) {
      setError(message(err));
    } finally {
      setMakingHeadOffice(false);
    }
  }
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
          Branches
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          {create && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => edit("Create branch")}
            >
              <Plus size={16} />
              Create branch
            </button>
          )}
        </div>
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
      {!read && (
        <div className="min-w-0 panel p-10 text-center text-muted">
          Your access does not include listing records.
          {update && (
            <form
              className="flex flex-wrap items-center gap-3 mt-4 justify-center"
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                edit(String(form.get("operation")), { id: form.get("id") });
              }}
            >
              <input
                className="min-w-0 max-w-full border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                required
                name="id"
                placeholder="Record UUID"
                pattern="[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"
              />
              <select
                className="min-w-0 max-w-full border border-line bg-panel px-3 py-2.5 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary disabled:opacity-60"
                name="operation"
                aria-label="Operation"
              >
                {Object.keys(forms)
                  .filter(
                    (mode) =>
                      !mode.startsWith("Create") &&
                      mode !== "Add day" &&
                      mode !== "Edit day",
                  )
                  .map((mode) => (
                    <option key={mode}>{mode}</option>
                  ))}
              </select>
              <button type="submit" className="btn bg-panel hover:bg-hover">
                Continue
              </button>
            </form>
          )}
        </div>
      )}
      {read && (
        <>
          <Filters
            fields={["status", "state"]}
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
              rows={visible}
              columns={[
                "branch_name",
                "email",
                "phone",
                "city",
                "state",
                "is_head_office",
                "status",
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
                "branch_name",
                "email",
                "phone",
                "address",
                "city",
                "state",
                "country",
                "gstin",
                "is_head_office",
                "status",
                "created_at",
              ]}
              labels={{ is_head_office: "Head office" }}
              renderValue={(key, value) => {
                if (key !== "is_head_office") return undefined;
                const isHeadOffice = Boolean(value);
                return (
                  <span className="inline-flex flex-wrap items-center gap-3">
                    <span>{isHeadOffice ? "True" : "False"}</span>
                    {!isHeadOffice && update && (
                      <Button
                        type="button"
                        variant="outline"
                        loading={makingHeadOffice}
                        disabled={makingHeadOffice}
                        onClick={() => makeHeadOffice(selected)}
                      >
                        Make true
                      </Button>
                    )}
                  </span>
                );
              }}
            />
            <PreviewActions>
              {update && (
                <button
                  type="button"
                  className="btn bg-panel hover:bg-hover"
                  onClick={() => edit("Edit details", selected)}
                >
                  Edit details
                </button>
              )}
              {update && (
                <button
                  type="button"
                  className="btn bg-panel hover:bg-hover"
                  onClick={() => edit("Change status", selected)}
                >
                  Change status
                </button>
              )}
              {can(auth, "branches", "delete") && (
                <DeleteRecord
                  label="branch"
                  name={title(selected)}
                  remove={() => api.delete(`/branch/delete/${selected.id}`)}
                  onDeleted={() => {
                    closeDetails();
                    reload((n) => n + 1);
                  }}
                />
              )}
            </PreviewActions>
          </div>
        </Popup>
      )}
      {action && (
        <Popup
          drawer={
            action.startsWith("Create ") ||
            action === "Edit details" ||
            forms[action].length > 5
          }
          title={action}
          close={() => setAction("")}
        >
          <RecordForm
            fields={forms[action]}
            initial={initial}
            save={save_branches}
            cancel={() => setAction("")}
          ></RecordForm>
        </Popup>
      )}
    </div>
  );
}
