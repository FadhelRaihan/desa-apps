import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { auditIdentitySchema } from "@/lib/validators/pengaduan";
import { auditPengaduanIdentity } from "@/services/pengaduan.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(["RW"]);
    const { id } = await context.params;
    const body = await request.json();
    const { reason } = auditIdentitySchema.parse(body);

    const result = await auditPengaduanIdentity(id, actor, reason);
    return jsonSuccess(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
