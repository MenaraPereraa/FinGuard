import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";

const BACKEND = process.env.BACKEND_URL ?? "http://localhost:8080";

export async function proxyAdminRequest(path: string, request: NextRequest, method: "GET" | "POST" | "PUT" | "DELETE") {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
  }
  const adminAPIKey = process.env.ADMIN_API_KEY;
  if (!adminAPIKey) {
    return NextResponse.json({ error: "Administrator API is not configured" }, { status: 503 });
  }

  try {
    const body = method === "POST" || method === "PUT" ? await request.text() : undefined;
    const response = await fetch(`${BACKEND}/api/admin/${path}`, {
      method,
      headers: {
        "X-Admin-API-Key": adminAPIKey,
        "X-Admin-User-ID": session.user.id,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body,
      cache: "no-store",
    });
    if (response.status === 204) {
      return new NextResponse(null, { status: 204 });
    }
    const payload = await response.text();
    return new NextResponse(payload, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
    });
  } catch (error) {
    console.error("admin API proxy failed:", error);
    return NextResponse.json({ error: "Unable to reach the admin service" }, { status: 502 });
  }
}
