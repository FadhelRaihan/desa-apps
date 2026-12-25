import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { deleteRt } from "@/services/rt.service";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(["RW"]);
    const { id } = await context.params;
    const result = await deleteRt(id, actor);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
