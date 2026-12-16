import plugin from "tailwindcss/plugin";

export const light_colors = {
  primary: "#008B8B",
  primary_hover: "#007575",
  secondary: "#45D5BF",
  sidebar: "#0B2339",
  sidebar_active: "#007D80",
  sidebar_text: "#E2E8F0",
  background: "#F1F5F9",
  surface: "#FFFFFF",
  surface_secondary: "#F8FAFC",
  text: "#0F172A",
  text_secondary: "#64748B",
  border: "#d1d5dc",
  success: "#16A34A",
  warning: "#F59E0B",
  error: "#DC2626",
  info: "#2563EB",
};
export const dark_colors = {
  primary: "#2DD4BF",
  primary_hover: "#14B8A6",
  secondary: "#5EEAD4",
  sidebar: "#091321",
  sidebar_active: "#134E4A",
  sidebar_text: "#E2E8F0",
  background: "#0F172A",
  surface: "#1E293B",
  surface_secondary: "#182335",
  text: "#F8FAFC",
  text_secondary: "#94A3B8",
  border: "#334155",
  success: "#4ADE80",
  warning: "#FBBF24",
  error: "#F87171",
  info: "#60A5FA",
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
