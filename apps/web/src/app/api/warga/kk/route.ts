import { z } from "zod";
import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { listKartuKeluargaForApprover } from "@/services/kk.service";

const statusQuerySchema = z
  .enum(["PENDING_RT", "APPROVED_RT", "APPROVED", "REJECTED"])
  .optional();

export async function GET(request: Request) {
  try {
    const actor = await requireRoles(["RT", "RW"]);
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status") ?? undefined;
    const status = statusQuerySchema.parse(statusParam);

    const items = await listKartuKeluargaForApprover(actor, status);
    return jsonSuccess({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
