import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { SIRENE_MANAGER_ROLES } from "@/lib/validators/sirene";
import { listAvailableTuyaCloudDevices } from "@/services/sirene.service";

export async function GET() {
  try {
    const actor = await requireRoles(SIRENE_MANAGER_ROLES);
    const discovery = await listAvailableTuyaCloudDevices(actor);
    return jsonSuccess(discovery);
  } catch (error) {
    return handleApiError(error);
  }
}
