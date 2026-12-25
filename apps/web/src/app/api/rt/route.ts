import { z } from "zod";
import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { listActiveRts } from "@/services/kk.service";
import { createRt, listRtsWithStats } from "@/services/rt.service";

const createRtSchema = z.object({
  nomorRt: z.coerce
    .number()
    .int("Nomor RT harus berupa bilangan bulat.")
    .min(1, "Nomor RT minimal 1.")
    .max(99, "Nomor RT maksimal 99."),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    if (searchParams.get("withStats") === "1") {
      await requireRoles(["RW"]);
      const rts = await listRtsWithStats();
      return jsonSuccess({ rts });
    }

    const rts = await listActiveRts();
    return jsonSuccess({ rts });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireRoles(["RW"]);
    const body = await request.json();
    const parsed = createRtSchema.parse(body);

    const created = await createRt(parsed.nomorRt, actor);
    return jsonSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
