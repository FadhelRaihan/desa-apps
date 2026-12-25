import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import {
  listRtsForPengurus,
  listWargaForPengurus,
} from "@/services/pengurus.service";

export async function GET(request: Request) {
  try {
    await requireRoles(["RW"]);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("q") ?? undefined;
    const [users, rts] = await Promise.all([
      listWargaForPengurus(search),
      listRtsForPengurus(),
    ]);
    return jsonSuccess({ users, rts });
  } catch (error) {
    return handleApiError(error);
  }
}
