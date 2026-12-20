import { cookies, headers } from "next/headers";
import { cache } from "react";
export const backend = process.env.NEXT_PUBLIC_API_BASE_URL;

export const session = cache(async () => {
  const [requestHeaders, jar] = await Promise.all([headers(), cookies()]);
  const token =
    requestHeaders.get("user_token") ||
    jar.get("user_token")?.value ||
    jar.get("Authorization")?.value;
  if (!token) return null;
  async function get(path: string) {
    const response = await fetch(backend + path, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    if ([401, 403].includes(response.status)) return null;
    if (!response.ok) {
      throw new Error(
        `Session request failed: GET ${path} (HTTP ${response.status})`,
      );
    }
    return (await response.json()).data;
  }
  const user = await get("/user/me");
  if (!user) return null;
  const [organization, branch] = await Promise.all([
    get("/organization/me"),
    user.branch_id ? get(`/branch/me/${user.branch_id}`) : null,
  ]);
  return {
    user,
    organization,
    branch,
    permissions: user.permissions || [],
  };
});
