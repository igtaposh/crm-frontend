"use client";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import RoleForm from "@/components/RoleForm";
import Button from "@/components/Button";
import { Plus } from "lucide-react";
import { api, message } from "@/api/base_url";
import { useAppSelector } from "@/redux/hooks";
import { toast } from "@/redux/provider";
import { can } from "@/constraints/permissions";
import { title, type Row } from "@/constraints/records";
import DeleteRecord from "@/components/DeleteRecord";
import Popup from "@/components/Popup";
import RecordForm, { type Field } from "@/components/RecordForm";
import { PreviewActions, PreviewFields } from "@/components/PreviewFields";
import Table from "@/components/Table";
import Filters, { filterRows } from "@/components/Filters";
import Pagination from "@/components/Pagination";
import ErrorMessage from "@/components/Error";
import Skeleton from "@/components/Skeleton";
const forms: Record<string, Field[]> = {
  "Create user": [
    { name: "branch_id", type: "uuid" },
    { name: "name", required: true },
    { name: "email", required: true, type: "email" },
    { name: "phone" },
    { name: "password_hash", required: true, type: "password" },
    { name: "role_id", required: true },
    { name: "designation" },
  ],
  "Change role": [{ name: "role_id", required: true }],
  "Change status": [
    {
      name: "status",
      required: true,
      choices: ["active", "inactive", "suspended"],
    },
  ],
};
export default function Users() {
  const auth = useAppSelector((s) => s.auth!);
  const [creatingRole, setCreatingRole] = useState(false);
  const read = can(auth, "users", "read");
  const create = can(auth, "users", "create");
  const update = can(auth, "users", "update");

  const [rows, setRows] = useState<Row[]>([]),
    [loading, setLoading] = useState(read),
    [error, setError] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({}),
    [page, setPage] = useState(1),
    [refresh, reload] = useState(0);
  const filtered = filterRows(rows, filters),
    visible = filtered.slice((page - 1) * 12, page * 12);

  const [action, setAction] = useState(""),
    [options, setOptions] = useState<Record<string, Row[]>>({}),
    [initial, setInitial] = useState<Row>({}),
    [preparing, setPreparing] = useState(false);
  useEffect(() => {
    if (!read) return;
    if (refresh) setPage(1);
    const controller = new AbortController();
    async function get_users() {
      setLoading(true);
      setError("");
      try {
        const { data } = await api.get("/user/all", {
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
    get_users();
    return () => controller.abort();
  }, [read, refresh]);
  async function edit(mode: string, row: Row = {}) {
    setPreparing(true);
    const choices: Record<string, Row[]> = {};
    const fields = forms[mode].map((f) => f.name);
    try {
      const values = { ...row };
      if (fields.includes("role_id"))
        choices.role_id = (await api.get("/user/role-options")).data.data;
      if (fields.includes("branch_id") && can(auth, "branches", "read"))
        choices.branch_id = (await api.get("/branch/all")).data.data;
      setOptions(choices);
      setInitial(values);
      setAction(mode);
    } catch (err) {
      setError(message(err));
      closeDetails();
    } finally {
      setPreparing(false);
    }
  }
  async function save_users(body: Row) {
    if (action === "Create user") await api.post("/user/create", body);
    if (action === "Change role")
      await api.patch(`/user/role/${initial.id}`, body);
    if (action === "Change status")
      await api.post(`/user/update/status/${initial.id}`, body);
    setAction("");
    closeDetails();
    toast("Changes saved");
    reload((n) => n + 1);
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
          Users
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          {create && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={preparing}
              onClick={() => edit("Create user")}
            >
              <Plus size={16} />
              Create user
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
      {preparing && <Skeleton />}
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
              <button
                type="submit"
                className="btn bg-panel hover:bg-hover"
              >
                Continue
              </button>
            </form>
          )}
        </div>
      )}
      {read && (
        <>
          <Filters
            fields={["status", "designation", "role"]}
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
                "name",
                "email",
                "designation",
                "role",
                "branch_id",
                "status",
                "last_login_at",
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
                "name",
                "email",
                "phone",
                "role",
                "designation",
                "status",
                "last_login_at",
                "created_at",
                "creator_name",
              ]}
              labels={{ role: "Role & permissions" }}
              wideFields={["role"]}
              renderValue={(key, value) => {
                if (key !== "role") return undefined;
                const permissions: Row[] = Array.isArray(selected.permissions)
                  ? selected.permissions
                  : [];
                return (
                  <div className="grid gap-2">
                    <span>{String(value || "—")}</span>
                    {permissions.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {permissions.map((perm) => (
                          <span
                            key={`${perm.module}-${perm.action}`}
                            className="border border-line bg-soft px-2 py-0.5 text-xs font-medium capitalize text-ink"
                          >
                            {perm.module}: {perm.action}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-muted">
                        No permissions assigned
                      </span>
                    )}
                  </div>
                );
              }}
            />
            <PreviewActions>
              {update && selected.id !== auth.user.id && (
                <Button
                  variant="outline"
                  onClick={() => edit("Change role", selected)}
                >
                  Edit
                </Button>
              )}
              {update && selected.id !== auth.user.id && (
                <button
                  type="button"
                  className="btn bg-panel hover:bg-hover"
                  disabled={preparing}
                  onClick={() => edit("Change status", selected)}
                >
                  Change status
                </button>
              )}
              {can(auth, "users", "delete") && selected.id !== auth.user.id && (
                <DeleteRecord
                  label="user"
                  name={title(selected)}
                  remove={() => api.delete(`/user/delete/${selected.id}`)}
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
      {creatingRole && (
        <RoleForm
          role={{}}
          close={() => setCreatingRole(false)}
          saved={(role) => {
            setOptions({ ...options, role_id: [...options.role_id, role] });
            setInitial({ ...initial, role_id: role.id });
            setCreatingRole(false);
          }}
        />
      )}
      {action && (
        <Popup
          drawer={forms[action].length > 5}
          title={action}
          close={() => setAction("")}
        >
          {options.role_id && can(auth, "roles", "create") && (
            <Button
              type="button"
              variant="outline"
              className="mb-4"
              onClick={() => setCreatingRole(true)}
            >
              Create custom role
            </Button>
          )}
          <RecordForm
            fields={forms[action]}
            initial={initial}
            options={options}
            save={save_users}
            cancel={() => setAction("")}
          ></RecordForm>
        </Popup>
      )}
    </div>
  );
}
