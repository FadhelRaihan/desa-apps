import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { isTuyaConfigured } from "@/lib/tuya";
import {
  registerSireneDeviceSchema,
  SIRENE_MANAGER_ROLES,
} from "@/lib/validators/sirene";
import {
  getPendingTuyaDevices,
  listMySireneDevices,
  registerSireneDevice,
} from "@/services/sirene.service";

export async function GET(request: Request) {
  try {
    const actor = await requireRoles(SIRENE_MANAGER_ROLES);
    const { searchParams } = new URL(request.url);
    const pendingToken = searchParams.get("pendingToken")?.trim();

    const [devices, pendingDevices] = await Promise.all([
      listMySireneDevices(actor),
      pendingToken
        ? getPendingTuyaDevices(actor, pendingToken)
        : Promise.resolve([]),
    ]);

    return jsonSuccess({
      tuyaConfigured: isTuyaConfigured(),
      devices,
      pendingDevices,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireRoles(SIRENE_MANAGER_ROLES);
    const body = await request.json();
    const input = registerSireneDeviceSchema.parse(body);

    const created = await registerSireneDevice(actor, input);
    return jsonSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
