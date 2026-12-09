import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { createPengaduanSchema } from "@/lib/validators/pengaduan";
import {
  createPengaduan,
  listPengaduanForActor,
} from "@/services/pengaduan.service";

export async function GET() {
  try {
    const actor = await requireAuth();
    const result = await listPengaduanForActor(actor);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await request.json();
    const input = createPengaduanSchema.parse(body);

    const created = await createPengaduan(actor, input);
    return jsonSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
