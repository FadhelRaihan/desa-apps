import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { authConfig } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";
import {
  clearFailedLoginAttempts,
  isLoginRateLimited,
  isUserSessionActive,
  recordFailedLoginAttempt,
  registerUserSession,
  revokeUserSession,
} from "@/lib/redis";
import { recordSecurityAudit } from "@/lib/security-audit";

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

        try {
          const locked = await isLoginRateLimited(email);
          if (locked) {
            return null;
          }
        } catch (error) {
          console.error("[Auth] Failed to check login rate limit:", error);
        }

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
          await recordFailedLoginAttempt(email)
            .then((attempts) => {
              if (attempts === 5) {
                recordSecurityAudit({
                  action: "LOGIN_LOCKED",
                  targetType: "User",
                  metadata: { email, attempts },
                });
              }
            })
            .catch(() => {});
          return null;
        }

        const isPasswordValid = await bcrypt.compare(
          parsed.data.password,
          user.password_hash
        );

        if (!isPasswordValid) {
          await recordFailedLoginAttempt(email)
            .then((attempts) => {
              if (attempts === 5) {
                recordSecurityAudit({
                  actorId: user.id,
                  action: "LOGIN_LOCKED",
                  targetType: "User",
                  targetId: user.id,
                  metadata: { email, attempts },
                });
              }
            })
            .catch(() => {});
          return null;
        }

        await clearFailedLoginAttempts(email).catch(() => {});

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
