import { z } from "zod";
import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { updateUserRole } from "@/services/pengurus.service";

const updateRoleSchema = z.object({
  role: z.enum(["WARGA", "RT", "SEKRETARIS", "BENDAHARA"]),
  replaceExistingRt: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const actor = await requireRoles(["RW"]);
    const { userId } = await context.params;
    const body = await request.json();
    const { role, replaceExistingRt } = updateRoleSchema.parse(body);

    const updated = await updateUserRole(userId, role, actor, {
      replaceExistingRt,
    });
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
