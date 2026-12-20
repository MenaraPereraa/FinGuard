import { NextRequest, NextResponse } from "next/server";
import { proxyAdminRequest } from "@/lib/admin-api";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!/^\d+$/.test(id) || Number(id) < 1) {
    return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
  }
  return proxyAdminRequest(`users/${id}/role`, request, "PUT");
}
