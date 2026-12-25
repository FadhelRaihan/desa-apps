import { z } from "zod";
import { AppError, handleApiError, jsonSuccess } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/redis";
import { getClientIp } from "@/lib/security-audit";
import { getKartuKeluargaStatus } from "@/services/kk.service";

const querySchema = z.object({
  noKk: z.string().trim().optional(),
  email: z.string().trim().optional(),
});

export async function GET(request: Request) {
  try {
    const ip = getClientIp(request);
    const allowed = await checkRateLimit(`ratelimit:kk-status:${ip}`, 10, 600);
    if (!allowed) {
      throw new AppError(
        429,
        "Terlalu banyak permintaan pengecekan status. Tunggu 10 menit sebelum mencoba lagi.",
        "RATE_LIMITED"
      );
    }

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
