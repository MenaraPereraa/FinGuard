import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();

    const backendRes = await fetch("http://localhost:8080/api/profile/change-theme", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: session.user.email,
        isDarkMode: body.isDarkMode,
      }),
    });

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (error) {
    console.error("Change Theme Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}