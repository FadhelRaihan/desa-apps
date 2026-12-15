import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { listSireneLogs } from "@/services/sirene.service";

export async function GET() {
  try {
    const actor = await requireAuth();
    const logs = await listSireneLogs(actor);
    return jsonSuccess({ items: logs });
  } catch (error) {
    return handleApiError(error);
  }
}
