import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8080";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Enter your email and password");
        }

        let res: Response;
        try {
          res = await fetch(`${BACKEND_URL}/api/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: credentials.email,
              password: credentials.password,
            }),
          });
        } catch {
          throw new Error("Unable to reach the server. Try again shortly.");
        }

        if (res.status === 401) {
          throw new Error("Invalid email or password");
        }
        if (!res.ok) {
          throw new Error("Sign in failed. Try again.");
        }

        const user = await res.json();

        return {
          id: String(user.id),
          email: user.email,
          name: `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim(),
          first_name: String(user.first_name ?? ""),
          last_name: String(user.last_name ?? ""),
          role: String(user.role).toUpperCase() === "ADMIN" ? "ADMIN" : "ANALYST",
        };
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60,
  },
  pages: {
    signIn: "/auth/signin",
  },
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.name = user.name ?? "";
        token.first_name = user.first_name;
        token.last_name = user.last_name;
      } else {
        const legacyUser = (token as unknown as { user?: { id?: string; role?: string; name?: string; first_name?: string; last_name?: string } }).user;
        if (!token.first_name && legacyUser?.first_name) token.first_name = legacyUser.first_name;
        if (!token.last_name && legacyUser?.last_name) token.last_name = legacyUser.last_name;
        if (!token.role && legacyUser?.role) {
          token.role = String(legacyUser.role).toUpperCase() === "ADMIN" ? "ADMIN" : "ANALYST";
        }
        if (!token.id && legacyUser?.id) token.id = legacyUser.id;
        if (!token.name && legacyUser?.name) token.name = legacyUser.name;
      }
      if (trigger === "update" && session?.user?.name) {
        token.name = session.user.name;
        const [firstName, ...rest] = String(session.user.name).trim().split(/\s+/);
        token.first_name = firstName ?? "";
        token.last_name = rest.join(" ");
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const legacyUser = (token as unknown as { user?: { id?: string; role?: string; name?: string; first_name?: string; last_name?: string } }).user;
        session.user.id = token.id ?? legacyUser?.id;
        session.user.role = token.role ?? (String(legacyUser?.role).toUpperCase() === "ADMIN" ? "ADMIN" : "ANALYST");
        session.user.name = token.name ?? legacyUser?.name ?? `${token.first_name ?? ""} ${token.last_name ?? ""}`.trim();
        session.user.first_name = token.first_name ?? legacyUser?.first_name;
        session.user.last_name = token.last_name ?? legacyUser?.last_name;
        if (!session.user.name && session.user.email) session.user.name = session.user.email.split("@")[0];
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};