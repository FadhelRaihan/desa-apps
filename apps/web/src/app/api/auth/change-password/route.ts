import { z } from "zod";
import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { changeOwnPasswordForRw } from "@/services/password-reset.service";

const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Kata sandi lama wajib diisi."),
    newPassword: z
      .string()
      .min(8, "Kata sandi baru minimal 8 karakter.")
      .max(100, "Kata sandi baru maksimal 100 karakter."),
    confirmPassword: z
      .string()
      .min(1, "Konfirmasi kata sandi wajib diisi."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Konfirmasi kata sandi tidak cocok.",
    path: ["confirmPassword"],
  });

export async function PATCH(request: Request) {
  try {
    const actor = await requireRoles(["RW"]);
    const body = await request.json();
    const parsed = changePasswordSchema.parse(body);

    const result = await changeOwnPasswordForRw(
      actor,
      parsed.currentPassword,
      parsed.newPassword
    );
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
