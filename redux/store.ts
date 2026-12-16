import { configureStore } from "@reduxjs/toolkit";
import auth from "./slices/authSlice";
import theme from "./slices/themeSlice";
import navigation from "./slices/navigationSlice";
export const makeStore = () =>
  configureStore({ reducer: { auth, theme, navigation } });
export type State = ReturnType<ReturnType<typeof makeStore>["getState"]>;
