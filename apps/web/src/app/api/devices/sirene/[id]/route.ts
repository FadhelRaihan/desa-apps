import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { SIRENE_MANAGER_ROLES } from "@/lib/validators/sirene";
import { deleteSireneDevice } from "@/services/sirene.service";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(SIRENE_MANAGER_ROLES);
    const { id } = await context.params;
    const result = await deleteSireneDevice(id, actor);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
