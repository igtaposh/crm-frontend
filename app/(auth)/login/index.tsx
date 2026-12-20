"use client";
import { useState } from "react";
import { Mail, LockKeyhole, ArrowRight } from "lucide-react";
import Link from "next/link";
import { api, message } from "@/api/base_url";
import Input from "@/components/Input";
import Button from "@/components/Button";
import ErrorMessage from "@/components/Error";

export default function Login() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");

  async function login_user(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      await api.post("/user/login", body);
      await api.get("/user/me");
      location.replace("/dashboard");
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }

  return (
    <form className="grid min-w-0 grid-cols-1 gap-5" onSubmit={login_user}>
      <div>
        <h1 className="font-semibold tracking-tight text-2xl md:text-[27px]">
          Welcome back
        </h1>
        <p className="text-muted">Sign in to your travel workspace.</p>
      </div>
      <Input
        label="Email address"
        icon={<Mail size={17} />}
        type="email"
        name="email"
        autoComplete="username"
        placeholder="you@company.com"
        required
      />
      <Input
        label="Password"
        icon={<LockKeyhole size={17} />}
        type="password"
        name="password"
        autoComplete="current-password"
        placeholder="Enter password"
        required
      />
      <Link
        className="transition-colors duration-200 text-primary-hover justify-self-end font-semibold"
        href="/reset"
      >
        Forgot password?
      </Link>
      <ErrorMessage text={error} />
      <Button loading={busy}>
        Sign in <ArrowRight size={17} />
      </Button>

      <Link
        href="/reset?verify=1"
        className="transition-colors duration-200 text-center text-muted"
      >
        Verify your email address
      </Link>
    </form>
  );
}
