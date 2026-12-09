import { z } from "zod";
import { AppError, handleApiError, jsonSuccess } from "@/lib/api-response";
import { getKartuKeluargaStatus } from "@/services/kk.service";

const querySchema = z.object({
  noKk: z.string().trim().optional(),
  email: z.string().trim().optional(),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = querySchema.parse({
      noKk: searchParams.get("noKk") ?? undefined,
      email: searchParams.get("email") ?? undefined,
    });

    if (!parsed.noKk && !parsed.email) {
      throw new AppError(
        400,
        "Masukkan Nomor KK atau Email untuk melihat status pendaftaran.",
        "QUERY_REQUIRED"
      );
    }

    const result = await getKartuKeluargaStatus(parsed);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
