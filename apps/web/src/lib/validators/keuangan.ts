import { z } from "zod";

export const keuanganPeriodSchema = z.object({
  bulan: z.coerce.number().int().min(1, "Bulan tidak valid.").max(12, "Bulan tidak valid."),
  tahun: z.coerce.number().int().min(2020, "Tahun minimal 2020.").max(2100, "Tahun maksimal 2100."),
});

export const transaksiKasSchema = z.object({
  jenis: z.enum(["PEMASUKAN", "PENGELUARAN"], {
    message: "Jenis transaksi harus PEMASUKAN atau PENGELUARAN.",
  }),
  keterangan: z
    .string()
    .trim()
    .min(3, "Keterangan minimal 3 karakter.")
    .max(200, "Keterangan maksimal 200 karakter."),
  nominal: z.coerce
    .number()
    .int("Nominal harus berupa angka bulat.")
    .positive("Nominal harus lebih dari 0.")
    .max(1_000_000_000, "Nominal maksimal Rp 1.000.000.000."),
  tanggal: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD."),
});

export const uploadLampiranSchema = keuanganPeriodSchema.extend({
  judul: z
    .string()
    .trim()
    .min(3, "Judul lampiran minimal 3 karakter.")
    .max(150, "Judul lampiran maksimal 150 karakter.")
    .optional(),
});

export type TransaksiKasInput = z.infer<typeof transaksiKasSchema>;

export async function parseTransaksiRequestBody(request: Request): Promise<{
  input: TransaksiKasInput;
  file: File | null;
  removeLampiran: boolean;
}> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const input = transaksiKasSchema.parse({
      jenis: formData.get("jenis"),
      keterangan: formData.get("keterangan"),
      nominal: formData.get("nominal"),
      tanggal: formData.get("tanggal"),
    });
    const rawFile = formData.get("file");
    const file =
      rawFile instanceof File && (rawFile.size > 0 || rawFile.name.trim().length > 0)
        ? rawFile
        : null;
    const removeLampiran = formData.get("removeLampiran") === "true";

    return { input, file, removeLampiran };
  }

  const body = (await request.json()) as Record<string, unknown>;
  const input = transaksiKasSchema.parse(body);
  return {
    input,
    file: null,
    removeLampiran: body?.removeLampiran === true,
  };
}
