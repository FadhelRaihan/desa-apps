import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { getActiveSireneForRt } from "@/services/sirene.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const actor = await requireAuth();
    const active = await getActiveSireneForRt(actor.rtId);

    return NextResponse.json(
      { ok: true, data: { active } },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
