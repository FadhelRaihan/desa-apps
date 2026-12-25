import { z } from "zod";
import { AppError, handleApiError, jsonSuccess } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/redis";
import { getClientIp } from "@/lib/security-audit";
import { memberInputSchema } from "@/lib/validators/member";
import { registerKartuKeluarga } from "@/services/kk.service";

const registerKkSchema = z
  .object({
    noKk: z
      .string()
      .trim()
      .regex(/^\d{16}$/, "Nomor KK harus terdiri dari tepat 16 angka."),
    rtId: z.string().min(1, "Wilayah RT wajib dipilih."),
    alamatLengkap: z
      .string()
      .trim()
      .min(5, "Alamat lengkap wajib diisi minimal 5 karakter."),
    members: z
      .array(memberInputSchema)
      .min(1, "Minimal 1 anggota keluarga wajib didaftarkan."),
  })
  .superRefine((data, ctx) => {
    if (!data.members[0]?.createAccount) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["members", 0, "createAccount"],
        message: "Anggota pertama sebagai pendaftar utama wajib membuat akun login.",
      });
    }
  });

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const allowed = await checkRateLimit(`ratelimit:kk-register:${ip}`, 5, 3600);
    if (!allowed) {
      throw new AppError(
        429,
        "Terlalu banyak percobaan pendaftaran KK. Coba kembali dalam 1 jam.",
        "RATE_LIMITED"
      );
    }

    const body = await request.json();
    const parsed = registerKkSchema.parse(body);
    const result = await registerKartuKeluarga(parsed);
    return jsonSuccess(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
