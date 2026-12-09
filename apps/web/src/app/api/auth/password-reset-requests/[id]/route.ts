import { z } from "zod";
import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { resolvePasswordResetRequest } from "@/services/password-reset.service";

const resolveSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  rejectedReason: z.string().trim().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(["RT", "RW"]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = resolveSchema.parse(body);

    const result = await resolvePasswordResetRequest(
      id,
      parsed.decision,
      actor,
      parsed.rejectedReason
    );
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
