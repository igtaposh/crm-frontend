import { session } from "@/api/session";
import { redirect } from "next/navigation";
import { MountainSnow } from "lucide-react";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (await session()) redirect("/dashboard");
  return (
    <main className="min-h-dvh min-w-dvw ">
      <section className="relative min-h-dvh flex flex-col isolate bg-[url('/summit.jpg')] bg-cover bg-center text-white p-8 lg:p-16">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-[160deg] from-sidebar/50 via-transparent via-1% to-sidebar/95"
        />
        <div className="flex flex-wrap items-center gap-3 text-xl font-semibold">
          <MountainSnow size={34} /> UTTARA{" "}
          <span className="font-normal opacity-70">CRM</span>
        </div>

        <div className="grid flex-1 place-items-center">
          <div className="relative z-10 w-full max-w-sm rounded-2xl border border-white/20 bg-white/10 p-7 shadow-2xl backdrop-blur-xl motion-safe:animate-appear dark:border-white/10 dark:bg-slate-950/35 dark:shadow-black/50 [&_input]:shadow-inner dark:[&_input]:border-white/10 dark:[&_input]:bg-slate-950/40 dark:[&_input]:placeholder:text-slate-400">
            {children}
          </div>
        </div>
        <div className="hidden lg:block max-w-md">
          <div className="uppercase tracking-[.24em] text-xs mb-4">
            Travel operations
          </div>
          <h1 className="font-semibold tracking-tight text-4xl leading-tight">
            Every journey starts
            <br />
            with a conversation.
          </h1>
        </div>
      </section>
    </main>
  );
}
