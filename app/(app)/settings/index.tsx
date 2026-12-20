"use client";
import { useState, useEffect } from "react";
import { useDispatch } from "react-redux";
import { useAppSelector } from "@/redux/hooks";
import { setDark } from "@/redux/slices/themeSlice";
import { collapse } from "@/redux/slices/navigationSlice";
import { can } from "@/constraints/permissions";
import type { Row } from "@/constraints/records";
import { api, message } from "@/api/base_url";
import { toast } from "@/redux/provider";
import RecordForm, { type Field } from "@/components/RecordForm";
import Details from "@/components/Details";
import Popup from "@/components/Popup";
import ErrorMessage from "@/components/Error";
export default function Settings() {
  const auth = useAppSelector((s) => s.auth!),
    dark = useAppSelector((s) => s.theme.dark),
    compact = useAppSelector((s) => s.navigation.collapsed),
    dispatch = useDispatch();
  const [mode, setMode] = useState(""),
    [requests, setRequests] = useState<Row[]>([]),
    [error, setError] = useState(""),
    [refresh, setRefresh] = useState(0);
  const { user, organization, branch } = auth;
  const change = can(auth, "organization", "update");
  useEffect(() => {
    if (refresh) setError("");
    if (change)
      api
        .post("/organization/update/request/all")
        .then((r) => setRequests(r.data.data))
        .catch((e) => {
          if (e.response?.status !== 404) setError(message(e));
        });
  }, [change, refresh]);
  const password = { name: "password", type: "password", required: true };
  const forms: Record<string, Field[]> = {
    "Edit profile": [
      { name: "name" },
      { name: "phone" },
      { name: "designation" },
      password,
    ],
    "Change password": [password, { ...password, name: "password_hash" }],
    "Change email": [
      { name: "new_email", type: "email", required: true },
      password,
    ],
    "Request changes": [
      "name",
      "legal_name",
      "email",
      "phone",
      "website",
      "gstin",
      "pan",
      "currency",
      "timezone",
    ].map((name) => ({ name })),
  };
  async function save(body: Row) {
    if (mode === "Request changes") {
      await api.post("/organization/update/request", body);
      setMode("");
      toast("Request submitted");
      setRefresh((n) => n + 1);
      return;
    }
    await api.patch(
      mode === "Change email" ? "/user/update/email" : "/user/update/profile",
      body,
    );
    location.replace(mode === "Edit profile" ? "/settings" : "/login");
  }
  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <h1 className="font-semibold tracking-tight text-2xl md:text-[27px]">
        Settings
      </h1>
      <div className="grid gap-5 xl:grid-cols-2 items-start">
        <section className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs grid grid-cols-1 gap-5">
          <h2 className="text-lg font-semibold tracking-tight">My profile</h2>
          <Details row={user} />

          <button
            type="button"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
            onClick={() => setMode("Edit profile")}
          >
            Edit profile
          </button>
          <h2
            id="security"
            className="text-lg font-semibold tracking-tight scroll-mt-24"
          >
            Password & security
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            {["Change password", "Change email"].map((a) => (
              <button
                type="button"
                key={a}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
                onClick={() => setMode(a)}
              >
                {a}
              </button>
            ))}
          </div>
        </section>
        <section className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs grid grid-cols-1 gap-5">
          <h2 className="text-lg font-semibold tracking-tight">Appearance</h2>
          <label className="min-w-0 text-[13px] font-medium flex flex-wrap items-center gap-3">
            <input
              className="size-4 accent-primary"
              type="checkbox"
              checked={dark}
              onChange={() => dispatch(setDark(!dark))}
            />
            Dark mode
          </label>
          <label className="min-w-0 text-[13px] font-medium flex flex-wrap items-center gap-3">
            <input
              className="size-4 accent-primary"
              type="checkbox"
              checked={compact}
              onChange={() => dispatch(collapse(!compact))}
            />
            Compact sidebar
          </label>
        </section>
        {organization && (
          <section className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs grid grid-cols-1 gap-5">
            <h2 className="text-lg font-semibold tracking-tight">
              Organization
            </h2>
            <Details row={organization} />
            {change && (
              <>
                <button
                  type="button"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 border border-line bg-panel px-4 py-2.5 hover:bg-canvas hover:text-primary"
                  onClick={() => setMode("Request changes")}
                >
                  Request changes
                </button>
                <ErrorMessage text={error} />
                {requests.map((r) => (
                  <div
                    className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs grid grid-cols-1 gap-5"
                    key={r.id}
                  >
                    <h3 className="text-[15px] font-semibold tracking-tight">
                      Request · {r.status}
                    </h3>
                    <Details row={r.requested_data} />
                    {r.status === "pending" && (
                      <button
                        type="button"
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 px-2 py-2.5 text-primary hover:bg-canvas"
                        onClick={async () => {
                          try {
                            await api.patch(
                              `/organization/update/request/cancel/${r.id}`,
                              {},
                            );
                            setRefresh((n) => n + 1);
                          } catch (err) {
                            setError(message(err));
                          }
                        }}
                      >
                        Cancel request
                      </button>
                    )}
                  </div>
                ))}
              </>
            )}
          </section>
        )}
        {branch && (
          <section className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs grid grid-cols-1 gap-5">
            <h2 className="text-lg font-semibold tracking-tight">My branch</h2>
            <Details row={branch} />
          </section>
        )}
      </div>
      {mode && (
        <Popup
          drawer={mode === "Edit profile" || mode === "Request changes"}
          title={mode}
          close={() => setMode("")}
        >
          <RecordForm
            fields={forms[mode]}
            initial={mode === "Edit profile" ? user : {}}
            save={save}
            cancel={() => setMode("")}
          >
            {mode === "Change password" && (
              <p className="text-muted col-span-full">
                Enter your current password first, then your new password.
                Changing it ends all sessions.
              </p>
            )}
            {mode === "Change email" && (
              <p className="text-muted col-span-full">
                Verify your new address before signing back in.
              </p>
            )}
          </RecordForm>
        </Popup>
      )}
    </div>
  );
}
