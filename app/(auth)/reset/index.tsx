"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, message } from "@/api/base_url";
import Input from "@/components/Input";
import Button from "@/components/Button";
import ErrorMessage from "@/components/Error";
export default function Reset() {
  const verify = useSearchParams().has("verify");
  const [email, setEmail] = useState(""),
    [token, setToken] = useState(""),
    [step, setStep] = useState(0),
    [wait, setWait] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    if (wait) {
      const timer = setTimeout(() => setWait(wait - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [wait]);
  async function submit(form: FormData, stage: number) {
    if (busy) return;
    setBusy(true);
    setError("");
    const body = { email, type: verify ? "verify" : "reset" };
    try {
      if (stage === 0) {
        await api.post("/user/otp/sent", body);
        setWait(60);
        setStep(1);
      }
      if (stage === 1) {
        const { data } = await api.patch("/user/otp/verify", {
          ...body,
          otp: form.get("otp"),
        });
        if (verify) {
          location.replace("/login");
          return;
        }
        setToken(data.reset_token);
        setStep(2);
      }
      if (stage === 2) {
        const password = form.get("password");
        if (password !== form.get("confirm")) {
          setError("Passwords must match.");
          return;
        }
        await api.patch("/user/reset/password", {
          password,
          reset_token: token,
        });
        location.replace("/login");
      }
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      key={step}
      className="grid min-w-0 grid-cols-1 gap-5 motion-safe:animate-appear"
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget), step);
      }}
    >
      <small className="text-xs text-muted">
        Step {step + 1} of {verify ? 2 : 3}
      </small>
      <h1 className="font-semibold tracking-tight text-2xl md:text-[27px]">
        {
          [
            verify ? "Verify email" : "Reset password",
            "Check your inbox",
            "Choose a new password",
          ][step]
        }
      </h1>
      {step === 0 ? (
        <Input
          type="email"
          label="Registered email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      ) : step === 1 ? (
        <>
          <p className="text-muted">
            Enter the six-digit code sent to {email}. It expires in 10 minutes.
          </p>
          <Input
            label="Verification code"
            name="otp"
            inputMode="numeric"
            pattern="[0-9]{6}"
            autoComplete="one-time-code"
            required
          />
          <Button
            type="button"
            variant="ghost"
            disabled={busy || wait > 0}
            onClick={() => submit(new FormData(), 0)}
          >
            Resend code {wait ? `in ${wait}s` : ""}
          </Button>
        </>
      ) : (
        <>
          <p className="text-muted">
            Use at least eight characters including uppercase, lowercase, a
            number and a special character.
          </p>
          <Input
            label="New password"
            name="password"
            type="password"
            minLength={8}
            required
          />
          <Input
            label="Confirm password"
            name="confirm"
            type="password"
            required
          />
        </>
      )}
      <ErrorMessage text={error} />
      <Button loading={busy}>
        {["Send code", "Verify code", "Reset password"][step]}
      </Button>
      <Link
        className="transition-colors duration-200 text-primary-hover text-center"
        href="/login"
      >
        Back to sign in
      </Link>
    </form>
  );
}
