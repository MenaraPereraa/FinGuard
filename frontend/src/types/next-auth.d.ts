import type { DefaultSession } from "next-auth";

type Role = "ANALYST" | "ADMIN";

declare module "next-auth" {
  interface User {
    id: string;
    role: Role;
    first_name?: string;
    last_name?: string;
  }
  interface Session {
    user: {
      id: string;
      role: Role;
      first_name?: string;
      last_name?: string;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role;
    first_name?: string;
    last_name?: string;
    name?: string;
  }
}