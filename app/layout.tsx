import "@fontsource-variable/inter";
import "./globals.css";
import { cookies } from "next/headers";
import Providers from "@/redux/provider";
import type {
  ColorTheme,
  FontFamily,
  ThemeMode,
} from "@/redux/slices/themeSlice";

export const metadata = { title: "Uttara CRM" };

const validModes: ThemeMode[] = ["light", "dark", "system"];
const validFonts: FontFamily[] = ["sans", "inter", "serif", "mono"];
const validColors: ColorTheme[] = ["amber", "blue", "emerald", "violet", "rose"];

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jar = await cookies();
  const dark = jar.get("dark")?.value === "true";

  const rawMode = jar.get("themeMode")?.value as ThemeMode;
  const themeMode: ThemeMode = validModes.includes(rawMode)
    ? rawMode
    : dark
      ? "dark"
      : "light";

  const rawSize = Number(jar.get("fontSize")?.value);
  const fontSize =
    Number.isFinite(rawSize) && rawSize >= 13 && rawSize <= 19 ? rawSize : 16;

  const rawFont = jar.get("fontFamily")?.value as FontFamily;
  const fontFamily: FontFamily = validFonts.includes(rawFont)
    ? rawFont
    : "sans";

  const rawColor = jar.get("colorTheme")?.value as ColorTheme;
  const colorTheme: ColorTheme = validColors.includes(rawColor)
    ? rawColor
    : "amber";

  return (
    <html
      lang="en"
      className={dark ? "dark" : ""}
      style={{ fontSize: `${fontSize}px` }}
      data-font={fontFamily}
      data-color={colorTheme}
    >
      <body className="min-h-dvh bg-canvas font-sans text-sm leading-[1.45] antialiased text-ink transition-colors duration-200 has-[dialog[open]]:overflow-hidden dark:scheme-dark">
        <Providers
          dark={dark}
          themeMode={themeMode}
          fontSize={fontSize}
          fontFamily={fontFamily}
          colorTheme={colorTheme}
          compact={jar.get("compact")?.value === "true"}
        >
          {children}
        </Providers>
      </body>
    </html>
  );
}
