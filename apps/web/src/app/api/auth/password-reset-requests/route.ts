import { z } from "zod";
import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { listPasswordResetRequests } from "@/services/password-reset.service";

const statusQuerySchema = z
  .enum(["PENDING", "APPROVED", "REJECTED"])
  .optional();

export async function GET(request: Request) {
  try {
    const actor = await requireRoles(["RT", "RW"]);
    const { searchParams } = new URL(request.url);
    const status = statusQuerySchema.parse(
      searchParams.get("status") ?? undefined
    );

    const items = await listPasswordResetRequests(actor, status);
    return jsonSuccess({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
