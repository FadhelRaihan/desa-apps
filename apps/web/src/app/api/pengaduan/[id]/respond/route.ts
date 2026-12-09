import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { respondPengaduanSchema } from "@/lib/validators/pengaduan";
import { respondPengaduan } from "@/services/pengaduan.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(["RT", "RW"]);
    const { id } = await context.params;
    const body = await request.json();
    const input = respondPengaduanSchema.parse(body);

    const updated = await respondPengaduan(id, actor, input);
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
