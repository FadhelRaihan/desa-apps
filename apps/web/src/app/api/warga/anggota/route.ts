import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { listPendingMembersForApprover } from "@/services/keluarga.service";

export async function GET() {
  try {
    const actor = await requireRoles(["RT", "RW"]);
    const items = await listPendingMembersForApprover(actor);
    return jsonSuccess({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
