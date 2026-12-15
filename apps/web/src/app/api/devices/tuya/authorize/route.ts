import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { SIRENE_MANAGER_ROLES } from "@/lib/validators/sirene";
import { createTuyaAuthorizeRedirect } from "@/services/sirene.service";

export async function GET() {
  try {
    const actor = await requireRoles(SIRENE_MANAGER_ROLES);
    const authorizeUrl = await createTuyaAuthorizeRedirect(actor);
    return NextResponse.redirect(authorizeUrl);
  } catch (error) {
    return handleApiError(error);
  }
}
