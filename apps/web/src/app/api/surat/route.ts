import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { createSuratSchema } from "@/lib/validators/surat";
import {
  createPengajuanSurat,
  listSuratForActor,
} from "@/services/surat.service";

export async function GET() {
  try {
    const actor = await requireAuth();
    const result = await listSuratForActor(actor);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await request.json();
    const input = createSuratSchema.parse(body);

    const created = await createPengajuanSurat(actor, input);
    return jsonSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
