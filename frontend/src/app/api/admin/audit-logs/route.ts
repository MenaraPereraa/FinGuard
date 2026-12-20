import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/admin-api";

export async function GET(request: NextRequest) {
  return proxyAdminRequest("audit-logs", request, "GET");
}
