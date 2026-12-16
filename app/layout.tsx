import "@fontsource-variable/inter/index.css";
import "./globals.css";
import { cookies } from "next/headers";
import Providers from "@/redux/provider";
export const metadata = { title: "Atlas · Travel CRM" };
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jar = await cookies(),
    dark = jar.get("dark")?.value === "true";
  return (
    <html lang="en" className={dark ? "dark" : ""}>
      <body className="min-h-dvh bg-canvas font-sans text-sm leading-relaxed text-ink transition-colors duration-200 has-[dialog[open]]:overflow-hidden dark:scheme-dark">
        <Providers dark={dark} compact={jar.get("compact")?.value === "true"}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
