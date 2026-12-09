import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { approveSuratRw } from "@/services/surat.service";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(["RW"]);
    const { id } = await context.params;
    const updated = await approveSuratRw(id, actor);
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
