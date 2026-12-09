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

export const authConfig = {
  trustHost: true,
  pages: {
    signIn: "/masuk",
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days for elder-friendly UX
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

      return true;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
