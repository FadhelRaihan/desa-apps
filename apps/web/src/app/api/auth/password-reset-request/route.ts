import { z } from "zod";
import { AppError, handleApiError, jsonSuccess } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/redis";
import { getClientIp } from "@/lib/security-audit";
import { createPasswordResetRequest } from "@/services/password-reset.service";

const resetRequestSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  newPassword: z.string().min(8, "Kata sandi baru minimal 8 karakter."),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const allowedIp = await checkRateLimit(`ratelimit:pw-reset:${ip}`, 3, 900);
    if (!allowedIp) {
      throw new AppError(
        429,
        "Terlalu banyak permintaan ubah kata sandi. Tunggu 15 menit lalu coba lagi.",
        "RATE_LIMITED"
      );
    }

    const body = await request.json();
    const parsed = resetRequestSchema.parse(body);
    const created = await createPasswordResetRequest(
      parsed.email,
      parsed.newPassword
    );
    return jsonSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
