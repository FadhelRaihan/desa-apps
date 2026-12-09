import { z } from "zod";
import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { createPasswordResetRequest } from "@/services/password-reset.service";

const resetRequestSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  newPassword: z.string().min(6, "Kata sandi baru minimal 6 karakter."),
});

export async function POST(request: Request) {
  try {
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
