import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
export type Permission = { id: string; module: string; action: string };
export type Session = {
  user: {
    id: string;
    name?: string;
    email: string;
    role?: string;
    role_id?: string;
    designation?: string;
    phone?: string;
    branch_id?: string;
  };
  organization: Record<string, string> | null;
  branch: Record<string, string> | null;
  permissions: Permission[];
};
const authSlice = createSlice({
  name: "auth",
  initialState: null as Session | null,
  reducers: { signedIn: (_, action: PayloadAction<Session>) => action.payload },
});
export const { signedIn } = authSlice.actions;
export default authSlice.reducer;
