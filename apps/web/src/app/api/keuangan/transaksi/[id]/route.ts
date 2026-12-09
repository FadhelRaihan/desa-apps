import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { transaksiKasSchema } from "@/lib/validators/keuangan";
import {
  deleteTransaksiKas,
  updateTransaksiKas,
} from "@/services/keuangan.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(["BENDAHARA"]);
    const { id } = await context.params;
    const body = await request.json();
    const input = transaksiKasSchema.parse(body);

    const updated = await updateTransaksiKas(id, actor, input);
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(["BENDAHARA"]);
    const { id } = await context.params;

    const result = await deleteTransaksiKas(id, actor);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
