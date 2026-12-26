"use client";
import { useState, useEffect } from "react";
import { Provider } from "react-redux";
import { makeStore } from "./store";
import {
  setThemePrefs,
  type ColorTheme,
  type FontFamily,
  type ThemeMode,
} from "./slices/themeSlice";
import { collapse } from "./slices/navigationSlice";

export function toast(text: string) {
  window.dispatchEvent(new CustomEvent("notice", { detail: text }));
}

function resolveDark(mode: ThemeMode, fallback: boolean) {
  if (mode === "dark") return true;
  if (mode === "light") return false;
  if (typeof window !== "undefined")
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  return fallback;
}

function applyAppearance(
  mode: ThemeMode,
  dark: boolean,
  fontSize: number,
  fontFamily: FontFamily,
  colorTheme: ColorTheme,
) {
  const root = document.documentElement;
  const isDark = mode === "system" ? resolveDark(mode, dark) : dark;
  root.classList.toggle("dark", isDark);
  root.style.fontSize = `${fontSize}px`;
  root.dataset.font = fontFamily;
  root.dataset.color = colorTheme;
}

export default function Providers({
  children,
  dark,
  themeMode,
  fontSize,
  fontFamily,
  colorTheme,
  compact,
}: {
  children: React.ReactNode;
  dark: boolean;
  themeMode: ThemeMode;
  fontSize: number;
  fontFamily: FontFamily;
  colorTheme: ColorTheme;
  compact: boolean;
}) {
  const [store] = useState(() => {
    const s = makeStore();
    s.dispatch(
      setThemePrefs({
        dark,
        mode: themeMode,
        fontSize,
        fontFamily,
        colorTheme,
      }),
    );
    s.dispatch(collapse(compact));
    return s;
  });
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let timer: number;
    function show(e: Event) {
      setNotice((e as CustomEvent).detail);
      clearTimeout(timer);
      timer = window.setTimeout(() => setNotice(""), 4000);
    }
    window.addEventListener("notice", show);

    function sync() {
      const { theme, navigation } = store.getState();
      applyAppearance(
        theme.mode,
        theme.dark,
        theme.fontSize,
        theme.fontFamily,
        theme.colorTheme,
      );
      const isDark =
        theme.mode === "system" ? resolveDark(theme.mode, theme.dark) : theme.dark;
      const cookieFlags = "Path=/; Max-Age=31536000; SameSite=Lax";
      document.cookie = `dark=${isDark}; ${cookieFlags}`;
      document.cookie = `themeMode=${theme.mode}; ${cookieFlags}`;
      document.cookie = `fontSize=${theme.fontSize}; ${cookieFlags}`;
      document.cookie = `fontFamily=${theme.fontFamily}; ${cookieFlags}`;
      document.cookie = `colorTheme=${theme.colorTheme}; ${cookieFlags}`;
      document.cookie = `compact=${navigation.collapsed}; ${cookieFlags}`;
    }

    sync();
    const stop = store.subscribe(sync);

    // Keep "System" theme in sync if the user changes their OS color scheme.
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = () => {
      if (store.getState().theme.mode === "system") sync();
    };
    media.addEventListener("change", onSystemChange);

    return () => {
      stop();
      media.removeEventListener("change", onSystemChange);
      window.removeEventListener("notice", show);
      clearTimeout(timer);
    };
  }, [store]);

  return (
    <Provider store={store}>
      {children}
      {notice && (
        <div
          role="status"
          className="motion-safe:animate-appear fixed bottom-8 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-sidebar px-6 py-4 text-white shadow-xl"
        >
          {notice}
        </div>
      )}
    </Provider>
  );
}
