import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { listWargaForPengurus } from "@/services/pengurus.service";

export async function GET(request: Request) {
  try {
    await requireRoles(["RW"]);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("q") ?? undefined;
    const users = await listWargaForPengurus(search);
    return jsonSuccess({ users });
  } catch (error) {
    return handleApiError(error);
  }
}
