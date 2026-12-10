import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  matcher: [
    "/masuk",
    "/beranda/:path*",
    "/surat/:path*",
    "/pengaduan/:path*",
    "/berita/:path*",
    "/keuangan/:path*",
    "/sirine/:path*",
    "/profil/:path*",
    "/warga/:path*",
  ],
};
