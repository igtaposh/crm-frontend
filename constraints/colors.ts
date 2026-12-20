import plugin from "tailwindcss/plugin";

export const light_colors = {
  primary: "#f59e0b",
  primary_hover: "#92400e",
  accent_text: "#0f172a",
  secondary: "#8b5cf6",
  sidebar: "#fafafa",
  sidebar_active: "#f59e0b",
  sidebar_text: "#0f172a",
  background: "#f3f4f6",
  canvas: "#e5e7eb",
  surface: "#ffffff",
  surface_secondary: "#fafafa",
  hover: "#eef0f4",
  selection: "#e3e8f2",
  text: "#0f172a",
  text_secondary: "#475569",
  border: "#94a3b8",
  strong: "#1e293b",
  pixel: "#1e293b",
  success: "#22c55e",
  warning: "#fb923c",
  error: "#ef4444",
  info: "#06b6d4",
};
export const dark_colors = {
  primary: "#ffd60a",
  primary_hover: "#ffd60a",
  accent_text: "#0b0d11",
  secondary: "#b58cff",
  sidebar: "#10141b",
  sidebar_active: "#ffd60a",
  sidebar_text: "#f3f6fb",
  background: "#0c0e12",
  canvas: "#07080b",
  surface: "#141820",
  surface_secondary: "#10141b",
  hover: "#1b2230",
  selection: "#202838",
  text: "#f3f6fb",
  text_secondary: "#93a1b8",
  border: "#2a3344",
  strong: "#414e66",
  pixel: "#000000",
  success: "#2ee579",
  warning: "#ff8c38",
  error: "#ff4d4d",
  info: "#2ae2ff",
};

// Tailwind emits both palettes at build time. The root dark class selects one.
function variables(colors: typeof light_colors) {
  return Object.fromEntries(
    Object.entries(colors).map(([key, value]) => [`--${key}`, value]),
  );
}
export default plugin(({ addBase }) => {
  addBase({
    ":root": variables(light_colors),
    ".dark": variables(dark_colors),
  });
});
