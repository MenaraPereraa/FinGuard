import { NextRequest, NextResponse } from "next/server";
import { proxyAdminRequest } from "@/lib/admin-api";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!/^\d+$/.test(id) || Number(id) < 1) {
    return NextResponse.json({ error: "Invalid blacklist id" }, { status: 400 });
  }
  return proxyAdminRequest(`blacklist/${id}`, request, "DELETE");
}
