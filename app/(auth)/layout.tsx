import { session } from "@/api/session";
import { redirect } from "next/navigation";
import { House } from "lucide-react";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (await session()) redirect("/dashboard");
  return (
    <main className="auth-shell grid min-h-dvh place-items-center px-4 py-5">
      <section className="w-full max-w-[420px] border-2 border-strong bg-panel p-[22px] shadow-lg">
        <header className="mb-4 flex items-center gap-3 border-b-2 border-line pb-3.5">
          <span className="brand-mark">
            <House size={18} fill="currentColor" />
          </span>
          <div>
            <h2 className="brand-title">Uttara CRM</h2>
            <p className="font-mono text-[11px] text-muted">
              Travel operations
            </p>
          </div>
        </header>
        {children}
      </section>
    </main>
  );
}
