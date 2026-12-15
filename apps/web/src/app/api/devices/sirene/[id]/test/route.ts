import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import {
  SIRENE_MANAGER_ROLES,
  testSireneDeviceSchema,
} from "@/lib/validators/sirene";
import { testSireneDeviceSwitch } from "@/services/sirene.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(SIRENE_MANAGER_ROLES);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = testSireneDeviceSchema.parse(body);

    const result = await testSireneDeviceSwitch(id, parsed.turnOn, actor);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
