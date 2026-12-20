"use client";
import { useEffect, useState } from "react";
import { api, message } from "@/api/base_url";
import { can } from "@/constraints/permissions";
import { label, type Row } from "@/constraints/records";
import { useAppSelector } from "@/redux/hooks";
import Button from "@/components/Button";
import DeleteRecord from "@/components/DeleteRecord";
import ErrorMessage from "@/components/Error";
import RoleForm from "@/components/RoleForm";
import Skeleton from "@/components/Skeleton";

export default function Roles() {
  const auth = useAppSelector((s) => s.auth!);
  const read = can(auth, "roles", "read");
  const [roles, setRoles] = useState<Row[]>([]);
  const [permissions, setPermissions] = useState<Row[]>([]);
  const [editing, setEditing] = useState<Row | null>(null);
  const [loading, setLoading] = useState(read);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!read) return;
    async function load() {
      try {
        const [roles, permissions] = await Promise.all([
          api.get("/user/roles"),
          api.get("/user/permissions"),
        ]);
        setRoles(roles.data.data);
        setPermissions(permissions.data.data);
      } catch (error) {
        setError(message(error));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [read]);
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">User roles</h1>
        {can(auth, "roles", "create") && (
          <Button onClick={() => setEditing({})}>Create role</Button>
        )}
      </div>
      <p className="text-sm text-muted">
        Default roles are shared. Create a custom role for your organization.
        Changes apply to everyone assigned to that role.
      </p>
      <ErrorMessage text={error} />
      {loading && <Skeleton />}
      {read &&
        roles.map((role) => {
          const assigned = permissions.filter((p) =>
            role.permissions.includes(p.id),
          );
          return (
            <section
              key={role.id}
              className="rounded-2xl border border-line bg-panel p-5"
            >
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-semibold">{role.name}</h2>
                <span className="mr-auto text-sm text-muted">
                  {role.shared ? "Default" : "Custom"}
                </span>
                {!role.shared &&
                  role.id !== auth.user.role_id &&
                  can(auth, "roles", "update") && (
                    <Button variant="outline" onClick={() => setEditing(role)}>
                      Edit
                    </Button>
                  )}
                {!role.shared && can(auth, "roles", "delete") && (
                  <DeleteRecord
                    label="role"
                    name={role.name}
                    remove={() => api.delete(`/user/roles/${role.id}`)}
                    onDeleted={() =>
                      setRoles(roles.filter((r) => r.id !== role.id))
                    }
                  />
                )}
              </div>
              <dl className="mt-3 grid gap-2 text-sm">
                {[...new Set(assigned.map((p) => p.module))].map((module) => (
                  <div
                    key={module}
                    className="flex flex-wrap gap-x-3 border-t border-line pt-2"
                  >
                    <dt className="w-44 font-medium">{label(module)}</dt>
                    <dd className="text-muted">
                      {assigned
                        .filter((p) => p.module === module)
                        .map((p) => p.action)
                        .join(", ")}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          );
        })}
      {editing && (
        <RoleForm
          role={editing}
          close={() => setEditing(null)}
          saved={(role) => {
            setRoles(
              editing.id
                ? roles.map((r) => (r.id === role.id ? role : r))
                : [...roles, role],
            );
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
