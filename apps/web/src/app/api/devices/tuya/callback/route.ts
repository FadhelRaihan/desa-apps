import { NextResponse } from "next/server";
import { AppError } from "@/lib/api-response";
import { handleTuyaOAuthCallback } from "@/services/sirene.service";

function getAppOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return new URL(request.url).origin;
}

export async function GET(request: Request) {
  const origin = getAppOrigin(request);
  const url = new URL(request.url);
  const errorParam = url.searchParams.get("error");
  const code = url.searchParams.get("code")?.trim();
  const state = url.searchParams.get("state")?.trim();

  if (errorParam) {
    const redirectUrl = new URL("/profil/sirine", origin);
    redirectUrl.searchParams.set(
      "tuyaError",
      "Otorisasi akun Tuya Smart Life dibatalkan atau ditolak."
    );
    return NextResponse.redirect(redirectUrl);
  }

  if (!code || !state) {
    const redirectUrl = new URL("/profil/sirine", origin);
    redirectUrl.searchParams.set(
      "tuyaError",
      "Parameter otorisasi Tuya (code/state) tidak lengkap."
    );
    return NextResponse.redirect(redirectUrl);
  }

  try {
    const { pendingToken } = await handleTuyaOAuthCallback(code, state);
    const redirectUrl = new URL("/profil/sirine", origin);
    redirectUrl.searchParams.set("tuyaPending", pendingToken);
    return NextResponse.redirect(redirectUrl);
  } catch (error) {
    const message =
      error instanceof AppError
        ? error.message
        : "Gagal menghubungkan akun Tuya Smart Life.";
    const redirectUrl = new URL("/profil/sirine", origin);
    redirectUrl.searchParams.set("tuyaError", message);
    return NextResponse.redirect(redirectUrl);
  }
}
