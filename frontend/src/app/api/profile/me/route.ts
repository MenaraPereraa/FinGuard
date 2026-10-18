import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8080";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const backendRes = await fetch(
      `${BACKEND_URL}/api/profile?email=${encodeURIComponent(session.user.email)}`,
      { cache: "no-store" }
    );

    if (!backendRes.ok) {
      return NextResponse.json(
        { error: "Failed to load profile" },
        { status: backendRes.status }
      );
    }

    const data = await backendRes.json();
    return NextResponse.json(data, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Profile route error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}