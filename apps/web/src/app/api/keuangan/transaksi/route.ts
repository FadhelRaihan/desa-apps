import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { parseTransaksiRequestBody } from "@/lib/validators/keuangan";
import { createTransaksiKas } from "@/services/keuangan.service";

export async function POST(request: Request) {
  try {
    const actor = await requireRoles(["BENDAHARA"]);
    const { input, file } = await parseTransaksiRequestBody(request);

    const created = await createTransaksiKas(actor, input, file);
    return jsonSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
