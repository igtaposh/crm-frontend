import { type NextRequest, NextResponse } from "next/server";
import { backend } from "@/api/session";
async function proxy(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  if (path[0]?.toLowerCase() === "admin")
    return new Response(null, { status: 404 });
  if (
    req.headers.get("x-crm") !== "workspace" ||
    req.headers.get("sec-fetch-site") === "cross-site" ||
    path.some((p) => !/^[-a-zA-Z0-9_]+$/.test(p))
  )
    return new Response(null, { status: 403 });
  const token = req.cookies.get("Authorization")?.value;
  try {
    const result = await fetch(
      `${backend}/${path.join("/")}${req.nextUrl.search}`,
      {
        method: req.method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: req.method === "GET" ? undefined : await req.text(),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(28000),
      },
    );
    const response = NextResponse.json(await result.json(), {
      status: result.status,
      headers: { "Cache-Control": "private, no-store" },
    });
    for (const cookie of result.headers.getSetCookie()) {
      const match = cookie.match(/^user_token=([^;]*)/);
      if (!match || (!result.ok && match[1])) continue;
      const options = {
        httpOnly: true,
        secure: true,
        sameSite: "strict" as const,
        path: "/",
        maxAge: match[1] ? 86400 : 0,
      };
      response.cookies.set("Authorization", match[1], options);
    }
    return response;
  } catch {
    return NextResponse.json({ message: "CRM unavailable" }, { status: 502 });
  }
}
export { proxy as GET, proxy as POST, proxy as PATCH, proxy as DELETE };
