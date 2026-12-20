import { redirect } from 'next/navigation';
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export default async function Home() {
    let session = null;
    try {
        session = await getServerSession(authOptions);
    } catch {
        session = null;
    }

    if (session?.user?.role === "ADMIN") {
        redirect('/admin');
    }
    if (session?.user?.role === "ANALYST") {
        redirect('/dashboard');
    }

    redirect('/auth/signin');
}