import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { triggerSirene } from "@/services/sirene.service";

export async function POST() {
  try {
    const actor = await requireAuth();
    const result = await triggerSirene(actor);
    return jsonSuccess(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
