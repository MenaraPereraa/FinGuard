import { redirect } from 'next/navigation';
import { getServerSession } from "next-auth";

export default async function Home() {
    let session = null;
    try {
        session = await getServerSession();
    } catch (error) {
        session = null;
    }

    if (session) {
        redirect('/dashboard');
    }

    redirect('/auth/signin');
}