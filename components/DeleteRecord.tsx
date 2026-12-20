"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { message } from "@/api/base_url";
import { toast } from "@/redux/provider";
import Button from "./Button";
import ErrorMessage from "./Error";
import Popup from "./Popup";

export default function DeleteRecord({
  label,
  name,
  remove,
  onDeleted,
}: {
  label: string;
  name: string;
  remove: () => Promise<unknown>;
  onDeleted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function close() {
    if (busy) return;
    setError("");
    setOpen(false);
  }

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await remove();
      setOpen(false);
      toast(`Deleted ${name}.`);
      onDeleted();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="danger"
        aria-label={`Delete ${label} ${name}`}
        onClick={() => setOpen(true)}
      >
        <Trash2 size={15} />
        Delete
      </Button>
      {open && (
        <Popup title={`Delete ${label}?`} close={close}>
          <div className="grid gap-4 text-sm">
            <p className="wrap-anywhere">
              Delete <strong>{name}</strong>?
            </p>
            {label === "user" && (
              <p>
                Existing records will keep this user’s name and show “No longer
                available”.
              </p>
            )}
            {label === "role" && (
              <p>Only unassigned custom roles can be deleted.</p>
            )}
            {label !== "role" && label !== "user" && (
              <p>
                This removes the record from active lists. Linked records and
                their history will remain available.
              </p>
            )}
            <ErrorMessage text={error} />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={close}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={busy}
                onClick={confirm}
              >
                Delete {label}
              </Button>
            </div>
          </div>
        </Popup>
      )}
    </>
  );
}
