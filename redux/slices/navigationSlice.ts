import { createSlice } from "@reduxjs/toolkit";
const slice = createSlice({
  name: "navigation",
  initialState: { collapsed: false, mobile: false },
  reducers: {
    collapse(state, action) {
      state.collapsed = action.payload;
    },
    mobile(state, action) {
      state.mobile = action.payload;
    },
  },
});
export const { collapse, mobile } = slice.actions;
export default slice.reducer;
