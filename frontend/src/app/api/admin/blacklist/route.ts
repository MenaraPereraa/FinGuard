import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/admin-api";

export async function GET(request: NextRequest) {
  return proxyAdminRequest("blacklist", request, "GET");
}

export async function POST(request: NextRequest) {
  return proxyAdminRequest("blacklist", request, "POST");
}
