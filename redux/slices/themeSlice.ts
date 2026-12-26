import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type ThemeMode = "light" | "dark" | "system";
export type FontFamily = "sans" | "inter" | "serif" | "mono";
export type ColorTheme = "amber" | "blue" | "emerald" | "violet" | "rose";

export type ThemeState = {
  dark: boolean;
  mode: ThemeMode;
  fontSize: number;
  fontFamily: FontFamily;
  colorTheme: ColorTheme;
};

const initialState: ThemeState = {
  dark: false,
  mode: "light",
  fontSize: 16,
  fontFamily: "sans",
  colorTheme: "amber",
};

const slice = createSlice({
  name: "theme",
  initialState,
  reducers: {
    setDark(state, action: PayloadAction<boolean>) {
      state.dark = action.payload;
      state.mode = action.payload ? "dark" : "light";
    },
    setThemeMode(state, action: PayloadAction<ThemeMode>) {
      state.mode = action.payload;
      if (action.payload === "dark") state.dark = true;
      if (action.payload === "light") state.dark = false;
    },
    setFontSize(state, action: PayloadAction<number>) {
      state.fontSize = Math.min(19, Math.max(13, action.payload));
    },
    setFontFamily(state, action: PayloadAction<FontFamily>) {
      state.fontFamily = action.payload;
    },
    setColorTheme(state, action: PayloadAction<ColorTheme>) {
      state.colorTheme = action.payload;
    },
    setThemePrefs(state, action: PayloadAction<Partial<ThemeState>>) {
      Object.assign(state, action.payload);
    },
    resetAppearance(state) {
      state.mode = "light";
      state.dark = false;
      state.fontSize = 16;
      state.fontFamily = "sans";
      state.colorTheme = "amber";
    },
  },
});

export const {
  setDark,
  setThemeMode,
  setFontSize,
  setFontFamily,
  setColorTheme,
  setThemePrefs,
  resetAppearance,
} = slice.actions;
export default slice.reducer;
