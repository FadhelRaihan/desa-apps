import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { rejectSuratSchema } from "@/lib/validators/surat";
import { rejectSurat } from "@/services/surat.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(["RT", "RW"]);
    const { id } = await context.params;
    const body = await request.json();
    const { reason } = rejectSuratSchema.parse(body);

    const updated = await rejectSurat(id, reason, actor);
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
