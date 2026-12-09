import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { activateAccountSchema } from "@/lib/validators/member";
import { activateMemberAccount } from "@/services/keluarga.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ memberId: string }> }
) {
  try {
    const actor = await requireAuth();
    const { memberId } = await context.params;
    const body = await request.json();
    const parsed = activateAccountSchema.parse(body);
    const updated = await activateMemberAccount(
      actor,
      memberId,
      parsed.email,
      parsed.password
    );
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
