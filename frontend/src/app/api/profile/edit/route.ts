import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8080";

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    if (name.length > 200) {
      return NextResponse.json({ error: "Name is too long" }, { status: 400 });
    }

    const backendRes = await fetch(`${BACKEND_URL}/api/profile/edit`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: session.user.email,
        name,
      }),
    });

    if (!backendRes.ok) {
      return NextResponse.json(
        { error: "Failed to update profile" },
        { status: backendRes.status }
      );
    }

    const data = await backendRes.json();
    return NextResponse.json({ ...data, name }, { status: 200 });
  } catch (error) {
    console.error("Edit profile route error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}