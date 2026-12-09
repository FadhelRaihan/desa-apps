import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { resolvePerubahanDataSchema } from "@/lib/validators/perubahan-data";
import { resolveChangeRequest } from "@/services/perubahan-data.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(["RT", "RW"]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = resolvePerubahanDataSchema.parse(body);
    const result = await resolveChangeRequest(
      id,
      parsed.decision,
      actor,
      parsed.rejectedReason
    );
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
