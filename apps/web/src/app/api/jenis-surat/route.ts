import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { listActiveJenisSurat } from "@/services/surat.service";

export async function GET() {
  try {
    await requireAuth();
    const list = await listActiveJenisSurat();
    return jsonSuccess(list);
  } catch (error) {
    return handleApiError(error);
  }
}
