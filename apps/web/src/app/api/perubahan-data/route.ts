import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { createPerubahanDataSchema } from "@/lib/validators/perubahan-data";
import {
  createChangeRequest,
  listMyChangeRequests,
} from "@/services/perubahan-data.service";

export async function GET() {
  try {
    const actor = await requireAuth();
    const items = await listMyChangeRequests(actor);
    return jsonSuccess({ items });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await request.json();
    const parsed = createPerubahanDataSchema.parse(body);
    const created = await createChangeRequest(actor, parsed);
    return jsonSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
