import { NextRequest, NextResponse } from "next/server";
import { proxyAdminRequest } from "@/lib/admin-api";

type RouteContext = { params: Promise<{ id: string }> };

async function getRulePath(context: RouteContext) {
  const { id } = await context.params;
  if (!/^\d+$/.test(id) || Number(id) < 1) {
    return null;
  }
  return `rules/${id}`;
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const path = await getRulePath(context);
  if (!path) return NextResponse.json({ error: "Invalid risk rule id" }, { status: 400 });
  return proxyAdminRequest(path, request, "PUT");
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const path = await getRulePath(context);
  if (!path) return NextResponse.json({ error: "Invalid risk rule id" }, { status: 400 });
  return proxyAdminRequest(path, request, "DELETE");
}
