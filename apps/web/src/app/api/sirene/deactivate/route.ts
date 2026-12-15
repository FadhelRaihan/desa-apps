import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { deactivateSireneSchema } from "@/lib/validators/sirene";
import { deactivateSirene } from "@/services/sirene.service";

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();
    let requestedRtId: string | undefined;

    const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
    if (contentType.includes("application/json")) {
      const rawBody = await request.json().catch(() => undefined);
      const parsed = deactivateSireneSchema.parse(rawBody);
      requestedRtId = parsed?.rtId;
    }

    const result = await deactivateSirene(actor, requestedRtId);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
