import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { toggleMySireneDeviceSchema } from "@/lib/validators/sirene";
import { toggleMyKkSireneDevice } from "@/services/sirene.service";

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await request.json();
    const parsed = toggleMySireneDeviceSchema.parse(body);

    const result = await toggleMyKkSireneDevice(
      parsed.deviceId,
      parsed.turnOn,
      actor
    );
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
