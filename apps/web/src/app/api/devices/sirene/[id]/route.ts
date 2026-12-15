import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { deleteSireneDevice } from "@/services/sirene.service";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await context.params;
    const result = await deleteSireneDevice(id, actor);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
