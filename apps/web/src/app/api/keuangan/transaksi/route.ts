import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { transaksiKasSchema } from "@/lib/validators/keuangan";
import { createTransaksiKas } from "@/services/keuangan.service";

export async function POST(request: Request) {
  try {
    const actor = await requireRoles(["BENDAHARA"]);
    const body = await request.json();
    const input = transaksiKasSchema.parse(body);

    const created = await createTransaksiKas(actor, input);
    return jsonSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
