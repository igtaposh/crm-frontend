import { createSlice } from "@reduxjs/toolkit";
const slice = createSlice({
  name: "theme",
  initialState: { dark: false },
  reducers: {
    setDark(state, action) {
      state.dark = action.payload;
    },
  },
});
export const { setDark } = slice.actions;
export default slice.reducer;
