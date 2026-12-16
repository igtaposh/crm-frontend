import axios from "axios";
export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL,
  withCredentials: true,
  timeout: 30000,
  headers: { "X-CRM": "workspace" },
});
api.interceptors.response.use(
  (r) => r,
  (error) => {
    if (
      error.response?.status === 401 &&
      !["/login", "/reset"].includes(location.pathname)
    )
      location.replace("/login");
    return Promise.reject(error);
  },
);
export function message(error: unknown) {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      console.log(error);
      return "Connection interrupted. Check your network and try again.";
    }
    if (error.response.status < 500)
      return error.response.data?.message || "Request could not be completed.";
  }
  return "The service is unavailable. Please try again shortly.";
}
