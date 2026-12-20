import { useEffect, useState } from "react";
import { api, message } from "@/api/base_url";
import type { Row } from "@/constraints/records";
import Popup from "./Popup";
import RecordForm from "./RecordForm";
import ErrorMessage from "./Error";
import Skeleton from "./Skeleton";

export default function RoleForm({
  role,
  close,
  saved,
}: {
  role: Row;
  close: () => void;
  saved: (role: Row) => void;
}) {
  const [permissions, setPermissions] = useState<Row[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    api
      .get("/user/permissions")
      .then((result) => setPermissions(result.data.data))
      .catch((error) => setError(message(error)));
  }, []);
  async function save(body: Row) {
    const result = role.id
      ? await api.patch(`/user/roles/${role.id}`, body)
      : await api.post("/user/roles", body);
    saved({
      ...result.data.data,
      permissions: body.permissions,
      shared: false,
    });
  }
  return (
    <Popup drawer title={role.id ? "Edit role" : "Create role"} close={close}>
      {error ? (
        <ErrorMessage text={error} />
      ) : !permissions.length ? (
        <Skeleton />
      ) : (
        <RecordForm
          initial={role}
          fields={[
            { name: "name", required: true },
            { name: "permissions", required: true },
          ]}
          options={{ permissions }}
          save={save}
          cancel={close}
        />
      )}
    </Popup>
  );
}
