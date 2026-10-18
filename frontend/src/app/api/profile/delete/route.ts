import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

export async function DELETE() {
  try {
    const session = await getServerSession();
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const backendRes = await fetch("http://localhost:8080/api/profile/delete", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: session.user.email,
      }),
    });

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (error) {
    console.error("Delete Account Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}