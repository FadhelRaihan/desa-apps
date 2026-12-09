import { z } from "zod";
import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { rejectPendingMember } from "@/services/keluarga.service";

const rejectSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Alasan penolakan wajib diisi minimal 3 karakter."),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(["RT", "RW"]);
    const { id } = await context.params;
    const body = await request.json();
    const { reason } = rejectSchema.parse(body);
    const updated = await rejectPendingMember(id, reason, actor);
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
