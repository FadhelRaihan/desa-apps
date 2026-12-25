import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { SIRENE_MANAGER_ROLES } from "@/lib/validators/sirene";
import { syncAllSireneDevicesStatus } from "@/services/sirene.service";

export async function POST() {
  try {
    const actor = await requireRoles(SIRENE_MANAGER_ROLES);
    const result = await syncAllSireneDevicesStatus(actor);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
