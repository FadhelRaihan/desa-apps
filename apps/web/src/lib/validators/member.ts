import { z } from "zod";

export const memberInputSchema = z
  .object({
    namaLengkap: z
      .string()
      .trim()
      .min(2, "Nama lengkap anggota minimal 2 karakter."),
    nik: z
      .string()
      .trim()
      .regex(/^\d{16}$/, "NIK harus terdiri dari tepat 16 angka."),
    jenisKelamin: z.enum(["LAKI_LAKI", "PEREMPUAN"], {
      errorMap: () => ({ message: "Jenis kelamin wajib dipilih." }),
    }),
    tanggalLahir: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal lahir wajib diisi dengan format valid.")
      .refine((value) => {
        const parsed = new Date(value);
        return !Number.isNaN(parsed.getTime()) && parsed <= new Date();
      }, "Tanggal lahir tidak boleh melebihi hari ini."),
    hubunganKk: z.enum(["KEPALA_KELUARGA", "ANGGOTA"]),
    noHp: z.string().trim().max(20, "Nomor HP maksimal 20 karakter.").optional(),
    createAccount: z.boolean().default(true),
    email: z.string().trim().optional(),
    password: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.createAccount) {
      if (!data.email || !z.string().email().safeParse(data.email).success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["email"],
          message: "Format email anggota tidak valid.",
        });
      }
      if (!data.password || data.password.length < 6) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["password"],
          message: "Kata sandi minimal 6 karakter.",
        });
      }
    }
  });

export const activateAccountSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(6, "Kata sandi minimal 6 karakter."),
});
