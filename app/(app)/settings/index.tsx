"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDispatch } from "react-redux";
import {
  Building2,
  KeyRound,
  Monitor,
  Moon,
  Palette,
  SlidersHorizontal,
  Sun,
  UserRound,
} from "lucide-react";
import { useAppSelector } from "@/redux/hooks";
import {
  resetAppearance,
  setColorTheme,
  setFontFamily,
  setFontSize,
  setThemeMode,
  type ColorTheme,
  type FontFamily,
  type ThemeMode,
} from "@/redux/slices/themeSlice";
import { collapse } from "@/redux/slices/navigationSlice";
import { can } from "@/constraints/permissions";
import type { Row } from "@/constraints/records";
import { api, message } from "@/api/base_url";
import { toast } from "@/redux/provider";
import Button from "@/components/Button";
import RecordForm, { type Field } from "@/components/RecordForm";
import { PreviewActions, PreviewFields } from "@/components/PreviewFields";
import Popup from "@/components/Popup";
import ErrorMessage from "@/components/Error";

type Tab = "general" | "profile" | "organization" | "security";

const validTabs: Tab[] = ["general", "profile", "organization", "security"];

const tabs: { id: Tab; label: string; icon: typeof SlidersHorizontal }[] = [
  { id: "general", label: "General", icon: SlidersHorizontal },
  { id: "profile", label: "My profile", icon: UserRound },
  { id: "organization", label: "Organization profile", icon: Building2 },
  { id: "security", label: "Password & security", icon: KeyRound },
];

const themeModes: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
];

const colorThemes: { id: ColorTheme; label: string; swatch: string }[] = [
  { id: "amber", label: "Amber", swatch: "#f59e0b" },
  { id: "blue", label: "Blue", swatch: "#3b82f6" },
  { id: "emerald", label: "Emerald", swatch: "#10b981" },
  { id: "violet", label: "Violet", swatch: "#8b5cf6" },
  { id: "rose", label: "Rose", swatch: "#f43f5e" },
];

const fontOptions: { id: FontFamily; label: string }[] = [
  { id: "sans", label: "System Sans" },
  { id: "inter", label: "Inter" },
  { id: "serif", label: "Serif" },
  { id: "mono", label: "Monospace" },
];

const selectStyle =
  "w-full max-w-xs border border-line bg-panel px-3 py-2.5 text-sm text-ink";

export default function Settings() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const auth = useAppSelector((s) => s.auth!);
  const theme = useAppSelector((s) => s.theme);
  const compact = useAppSelector((s) => s.navigation.collapsed);
  const dispatch = useDispatch();

  const requestedTab = searchParams.get("tab") as Tab | null;
  const activeTab: Tab =
    requestedTab && validTabs.includes(requestedTab) ? requestedTab : "general";

  const [tab, setTab] = useState<Tab>(activeTab);
  const [mode, setMode] = useState("");
  const [requests, setRequests] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const { user, organization, branch } = auth;
  const canEditOrg = can(auth, "organization", "update");

  // Keep the visible tab in sync with ?tab=... (works even when already on /settings)
  // and still support old #security links.
  useEffect(() => {
    if (requestedTab && validTabs.includes(requestedTab)) {
      setTab(requestedTab);
      return;
    }
    const hash = window.location.hash.replace("#", "") as Tab;
    if (validTabs.includes(hash)) {
      setTab(hash);
      return;
    }
    setTab("general");
  }, [requestedTab]);

  useEffect(() => {
    if (refresh) setError("");
    if (canEditOrg) {
      api
        .post("/organization/update/request/all")
        .then((r) => setRequests(r.data.data))
        .catch((e) => {
          if (e.response?.status !== 404) setError(message(e));
        });
    }
  }, [canEditOrg, refresh]);

  const passwordField: Field = {
    name: "password",
    type: "password",
    required: true,
  };

  const forms: Record<string, Field[]> = {
    "Edit profile": [
      { name: "name" },
      { name: "phone" },
      { name: "designation" },
      passwordField,
    ],
    "Change password": [
      passwordField,
      { ...passwordField, name: "password_hash" },
    ],
    "Change email": [
      { name: "new_email", type: "email", required: true },
      passwordField,
    ],
    "Edit organization": [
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
    if (mode === "Edit organization") {
      await api.post("/organization/update/request", body);
      setMode("");
      toast("Organization change request submitted");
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

      {/* Top section buttons */}
      <nav
        aria-label="Settings sections"
        className="flex flex-wrap items-center gap-2 border-b border-line pb-3"
      >
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <Button
              key={item.id}
              type="button"
              variant={active ? "primary" : "outline"}
              aria-pressed={active}
              onClick={() => {
                setTab(item.id);
                router.replace(`/settings?tab=${item.id}`);
              }}
            >
              <Icon size={16} />
              {item.label}
            </Button>
          );
        })}
      </nav>

      {/* General tab */}
      {tab === "general" && (
        <div className="grid min-w-0 max-w-3xl gap-5">
          <section className="panel grid gap-4 p-5">
            <h2 className="text-lg font-semibold tracking-tight">Theme style</h2>
            <p className="text-xs text-muted">
              Choose Light, Dark, or follow your device&apos;s System setting.
            </p>
            <div className="flex flex-wrap gap-2">
              {themeModes.map((option) => {
                const Icon = option.icon;
                const active = theme.mode === option.id;
                return (
                  <Button
                    key={option.id}
                    type="button"
                    variant={active ? "primary" : "outline"}
                    aria-pressed={active}
                    onClick={() => dispatch(setThemeMode(option.id))}
                  >
                    <Icon size={16} />
                    {option.label}
                  </Button>
                );
              })}
            </div>
          </section>

          <section className="panel grid gap-4 p-5">
            <div className="flex items-center gap-2">
              <Palette size={18} className="text-primary-hover" />
              <h2 className="text-lg font-semibold tracking-tight">
                Color theme
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {colorThemes.map((option) => {
                const active = theme.colorTheme === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => dispatch(setColorTheme(option.id))}
                    className={`btn ${active ? "btn-primary" : "bg-panel hover:bg-hover"}`}
                  >
                    <span
                      className="size-4 border-2 border-strong"
                      style={{ backgroundColor: option.swatch }}
                    />
                    {option.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel grid gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold tracking-tight">
                Font size
              </h2>
              <span className="border border-line bg-soft px-2 py-0.5 text-xs font-semibold tabular-nums">
                {theme.fontSize}px
              </span>
            </div>
            <input
              type="range"
              min={13}
              max={19}
              step={1}
              value={theme.fontSize}
              aria-label="Font size"
              onChange={(event) =>
                dispatch(setFontSize(Number(event.target.value)))
              }
              className="w-full max-w-md cursor-pointer accent-primary"
            />
            <div className="flex justify-between max-w-md text-xs text-muted">
              <span>Small (13px)</span>
              <span>Default (16px)</span>
              <span>Large (19px)</span>
            </div>
            <p className="border border-line bg-soft p-3 text-sm">
              Preview: The quick brown fox jumps over the lazy dog — 12345.
            </p>
          </section>

          <section className="panel grid gap-4 p-5">
            <h2 className="text-lg font-semibold tracking-tight">
              Font family
            </h2>
            <label className="grid gap-1.5 text-[13px] font-medium">
              Select font
              <select
                value={theme.fontFamily}
                onChange={(event) =>
                  dispatch(setFontFamily(event.target.value as FontFamily))
                }
                className={selectStyle}
              >
                {fontOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <section className="panel grid gap-4 p-5">
            <h2 className="text-lg font-semibold tracking-tight">Layout</h2>
            <label className="flex items-center gap-3 text-[13px] font-medium">
              <input
                className="size-4 accent-primary"
                type="checkbox"
                checked={compact}
                onChange={() => dispatch(collapse(!compact))}
              />
              Compact sidebar
            </label>
            <div className="flex flex-wrap gap-2 border-t border-line pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  dispatch(resetAppearance());
                  toast("Appearance reset to defaults");
                }}
              >
                Reset appearance
              </Button>
            </div>
          </section>
        </div>
      )}

      {/* My profile tab */}
      {tab === "profile" && (
        <div className="grid min-w-0 max-w-3xl gap-5">
          <section className="panel grid gap-5 p-5">
            <h2 className="text-lg font-semibold tracking-tight">My profile</h2>
            <PreviewFields
              row={user}
              fields={[
                "name",
                "email",
                "phone",
                "designation",
                "role",
                "status",
                "email_verified",
                "last_login_at",
                "created_at",
              ]}
            />
            <PreviewActions>
              <Button
                type="button"
                variant="primary"
                onClick={() => setMode("Edit profile")}
              >
                Edit profile
              </Button>
            </PreviewActions>
          </section>

          {branch && (
            <section className="panel grid gap-5 p-5">
              <h2 className="text-lg font-semibold tracking-tight">
                My branch
              </h2>
              <PreviewFields
                row={branch}
                fields={[
                  "branch_name",
                  "email",
                  "phone",
                  "address",
                  "city",
                  "state",
                  "country",
                  "gstin",
                  "status",
                ]}
              />
            </section>
          )}
        </div>
      )}

      {/* Organization profile tab */}
      {tab === "organization" && (
        <div className="grid min-w-0 max-w-3xl gap-5">
          <section className="panel grid gap-5 p-5">
            <h2 className="text-lg font-semibold tracking-tight">
              Organization profile
            </h2>
            {organization ? (
              <>
                <PreviewFields
                  row={organization}
                  fields={[
                    "name",
                    "legal_name",
                    "email",
                    "phone",
                    "website",
                    "gstin",
                    "pan",
                    "currency",
                    "timezone",
                    "status",
                    "created_at",
                  ]}
                  renderValue={(key, value) => {
                    if (key === "currency" && value)
                      return String(value).toUpperCase();
                    if (key === "pan" && value)
                      return String(value).toUpperCase();
                    return undefined;
                  }}
                />
                {canEditOrg && (
                  <PreviewActions>
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => setMode("Edit organization")}
                    >
                      Edit organization
                    </Button>
                  </PreviewActions>
                )}
              </>
            ) : (
              <p className="text-sm text-muted">
                Organization details are not available for this account.
              </p>
            )}
          </section>

          {canEditOrg && (
            <div className="grid gap-4">
              <ErrorMessage text={error} />
              {requests.map((r) => (
                <section key={r.id} className="panel grid gap-4 p-5">
                  <h3 className="text-[15px] font-semibold tracking-tight">
                    Update request · {r.status}
                  </h3>
                  <PreviewFields
                    row={r.requested_data || {}}
                    fields={[
                      "name",
                      "legal_name",
                      "email",
                      "phone",
                      "website",
                      "gstin",
                      "pan",
                      "currency",
                      "timezone",
                    ].filter((key) => r.requested_data?.[key] != null && r.requested_data?.[key] !== "")}
                  />
                  {r.status === "pending" && (
                    <PreviewActions>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={async () => {
                          try {
                            await api.patch(
                              `/organization/update/request/cancel/${r.id}`,
                              {},
                            );
                            toast("Request cancelled");
                            setRefresh((n) => n + 1);
                          } catch (err) {
                            setError(message(err));
                          }
                        }}
                      >
                        Cancel request
                      </Button>
                    </PreviewActions>
                  )}
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Password & security tab */}
      {tab === "security" && (
        <div className="grid min-w-0 max-w-3xl gap-5">
          <section className="panel grid gap-4 p-5">
            <h2 className="text-lg font-semibold tracking-tight">
              Change password
            </h2>
            <p className="text-sm text-muted">
              Update your account password. Changing your password will sign you
              out of all active sessions.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="primary"
                onClick={() => setMode("Change password")}
              >
                Change password
              </Button>
            </div>
          </section>

          <section className="panel grid gap-4 p-5">
            <h2 className="text-lg font-semibold tracking-tight">
              Change email
            </h2>
            <p className="text-sm text-muted">
              Current email:{" "}
              <strong className="text-ink">{user.email || "—"}</strong>. You
              will need to verify your new email address before signing back in.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setMode("Change email")}
              >
                Change email
              </Button>
            </div>
          </section>
        </div>
      )}

      {/* Action popup / drawer */}
      {mode && (
        <Popup
          drawer={mode === "Edit profile" || mode === "Edit organization"}
          title={mode}
          close={() => setMode("")}
        >
          <RecordForm
            fields={forms[mode]}
            initial={
              mode === "Edit profile"
                ? user
                : mode === "Edit organization"
                  ? organization || {}
                  : {}
            }
            save={save}
            cancel={() => setMode("")}
          >
            {mode === "Change password" && (
              <p className="col-span-full text-sm text-muted">
                Enter your current password first, then your new password.
                Changing it ends all sessions.
              </p>
            )}
            {mode === "Change email" && (
              <p className="col-span-full text-sm text-muted">
                Verify your new address before signing back in.
              </p>
            )}
            {mode === "Edit organization" && (
              <p className="col-span-full text-sm text-muted">
                Changes are submitted as an organization update request for
                approval.
              </p>
            )}
          </RecordForm>
        </Popup>
      )}
    </div>
  );
}
