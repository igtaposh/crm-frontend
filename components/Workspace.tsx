"use client";
import { usePathname } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import { useAppSelector } from "@/redux/hooks";
import { signedIn, type Session } from "@/redux/slices/authSlice";
import { allowed } from "@/constraints/permissions";
import Sidenav from "./Sidenav";
import Navbar from "./Navbar";
import Skeleton from "./Skeleton";
export default function Workspace({
  auth,
  children,
}: {
  auth: Session;
  children: React.ReactNode;
}) {
  const dispatch = useDispatch(),
    pathname = usePathname(),
    path = pathname.split("/")[1];
  const planner = /^\/queries\/[^/]+\/?$/.test(pathname);
  const current = useAppSelector((s) => s.auth),
    compact = useAppSelector((s) => s.navigation.collapsed);
  useEffect(() => {
    dispatch(signedIn(auth));
  }, [dispatch, auth]);
  if (current !== auth) return <Skeleton />;
  return (
    <>
      <Sidenav />
      <div
        className={`transition-[margin] duration-200 ${compact ? "lg:ml-18" : "lg:ml-62"}`}
      >
        <Navbar />
        <main
          key={path}
          className={
            planner
              ? "min-w-0"
              : "motion-safe:animate-appear mx-auto max-w-[1700px] p-4 md:p-7"
          }
        >
          {allowed(auth, path) ? (
            children
          ) : (
            <section className="min-w-0 rounded-2xl border border-line bg-panel shadow-xs p-10 text-center text-muted">
              <h2 className="text-lg font-semibold tracking-tight">
                Access denied
              </h2>
              Your account doesn’t have permission to open this page.
            </section>
          )}
        </main>
      </div>
    </>
  );
}
