import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { createTuyaAuthorizeRedirect } from "@/services/sirene.service";

export async function GET() {
  try {
    const actor = await requireAuth();
    const authorizeUrl = await createTuyaAuthorizeRedirect(actor);
    return NextResponse.redirect(authorizeUrl);
  } catch (error) {
    return handleApiError(error);
  }
}
