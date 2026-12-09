import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { authConfig } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";
import {
  isUserSessionActive,
  registerUserSession,
  revokeUserSession,
} from "@/lib/redis";

const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Alamat Email", type: "email" },
        password: { label: "Kata Sandi", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = loginSchema.safeParse(rawCredentials);
        if (!parsed.success) {
          return null;
        }

        const email = parsed.data.email.toLowerCase();
        const user = await prisma.user.findUnique({
          where: { email },
          include: { kk: { select: { status: true } } },
        });

        if (
          !user ||
          !user.email ||
          !user.password_hash ||
          !user.is_active ||
          user.status_anggota !== "APPROVED" ||
          user.kk.status !== "APPROVED"
        ) {
          return null;
        }

        const isPasswordValid = await bcrypt.compare(
          parsed.data.password,
          user.password_hash
        );

        if (!isPasswordValid) {
          return null;
        }

        return {
          id: user.id,
          name: user.nama_lengkap,
          email: user.email,
          role: user.role,
          rtId: user.rt_id,
          kkId: user.kk_id,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user }) {
      if (user && user.id) {
        const sessionId = crypto.randomUUID();
        token.userId = user.id;
        token.role = user.role;
        token.rtId = user.rtId;
        token.kkId = user.kkId;
        token.sessionId = sessionId;
        token.revoked = false;

        try {
          await registerUserSession(user.id, sessionId);
        } catch (error) {
          console.error("[Auth] Failed to register Redis session:", error);
        }
        return token;
      }

      if (token.userId && token.sessionId) {
        try {
          const active = await isUserSessionActive(token.userId, token.sessionId);
          if (!active) {
            token.revoked = true;
          }
        } catch (error) {
          console.error("[Auth] Failed to verify Redis session:", error);
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (token.revoked || !token.userId || !token.role || !token.rtId || !token.kkId) {
        throw new Error("Sesi tidak lagi aktif. Silakan masuk kembali.");
      }

      session.user.id = token.userId;
      session.user.role = token.role;
      session.user.rtId = token.rtId;
      session.user.kkId = token.kkId;
      session.sessionId = token.sessionId;
      return session;
    },
  },
  events: {
    async signOut(message) {
      if ("token" in message && message.token?.userId && message.token?.sessionId) {
        try {
          await revokeUserSession(message.token.userId, message.token.sessionId);
        } catch (error) {
          console.error("[Auth] Failed to revoke Redis session on signOut:", error);
        }
      }
    },
  },
});
