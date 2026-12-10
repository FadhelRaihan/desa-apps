import type { NextAuthConfig } from "next-auth";

const PROTECTED_PREFIXES = [
  "/beranda",
  "/surat",
  "/pengaduan",
  "/berita",
  "/keuangan",
  "/sirine",
  "/profil",
  "/warga",
];

const SESSION_MAX_AGE = 30 * 24 * 60 * 60; // 30 days for elder-friendly UX
const useSecureCookies = process.env.AUTH_URL?.startsWith("https://") ?? false;

export const authConfig = {
  trustHost: true,
  useSecureCookies,
  cookies: {
    sessionToken: {
      name: useSecureCookies
        ? "__Secure-authjs.session-token"
        : "authjs.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: useSecureCookies,
        maxAge: SESSION_MAX_AGE,
      },
    },
  },
  pages: {
    signIn: "/masuk",
  },
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE,
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = Boolean(auth?.user);
      const isProtected = PROTECTED_PREFIXES.some((prefix) =>
        nextUrl.pathname.startsWith(prefix)
      );

      if (isProtected && !isLoggedIn) {
        return false;
      }

      if (isLoggedIn && nextUrl.pathname === "/masuk") {
        return Response.redirect(new URL("/beranda", nextUrl));
      }

      return true;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
