"use client";
import { useState, useEffect } from "react";
import { Provider } from "react-redux";
import { makeStore } from "./store";
import { setDark } from "./slices/themeSlice";
import { collapse } from "./slices/navigationSlice";
export function toast(text: string) {
  window.dispatchEvent(new CustomEvent("notice", { detail: text }));
}
export default function Providers({
  children,
  dark,
  compact,
}: {
  children: React.ReactNode;
  dark: boolean;
  compact: boolean;
}) {
  const [store] = useState(() => {
    const s = makeStore();
    s.dispatch(setDark(dark));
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
    const stop = store.subscribe(() => {
      const { theme, navigation } = store.getState();
      document.documentElement.classList.toggle("dark", theme.dark);
      document.cookie = `dark=${theme.dark}; Path=/; Max-Age=31536000; SameSite=Lax`;
      document.cookie = `compact=${navigation.collapsed}; Path=/; Max-Age=31536000; SameSite=Lax`;
    });
    return () => {
      stop();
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
