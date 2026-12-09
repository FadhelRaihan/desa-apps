import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { approvePendingMember } from "@/services/keluarga.service";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(["RT", "RW"]);
    const { id } = await context.params;
    const updated = await approvePendingMember(id, actor);
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
