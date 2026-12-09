import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { listChangeRequestsForApprover } from "@/services/perubahan-data.service";

export async function GET() {
  try {
    const actor = await requireRoles(["RT", "RW"]);
    const items = await listChangeRequestsForApprover(actor);
    return jsonSuccess({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
