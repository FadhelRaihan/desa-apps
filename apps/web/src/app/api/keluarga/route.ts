import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { memberInputSchema } from "@/lib/validators/member";
import { addFamilyMember, getMyFamily } from "@/services/keluarga.service";

export async function GET() {
  try {
    const actor = await requireAuth();
    const family = await getMyFamily(actor);
    return jsonSuccess(family);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await request.json();
    const parsed = memberInputSchema.parse(body);
    const created = await addFamilyMember(actor, parsed);
    return jsonSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
