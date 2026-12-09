import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { getSuratDetail } from "@/services/surat.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await context.params;
    const detail = await getSuratDetail(id, actor);
    return jsonSuccess(detail);
  } catch (error) {
    return handleApiError(error);
  }
}
