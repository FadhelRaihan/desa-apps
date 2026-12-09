import type { Role } from "@prisma/client";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    role: Role;
    rtId: string;
    kkId: string;
  }

  interface Session {
    user: {
      id: string;
      role: Role;
      rtId: string;
      kkId: string;
    } & DefaultSession["user"];
    sessionId?: string;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    userId?: string;
    role?: Role;
    rtId?: string;
    kkId?: string;
    sessionId?: string;
    revoked?: boolean;
  }
}
