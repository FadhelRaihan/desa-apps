import { z } from "zod";

export const createSuratSchema = z.object({
  jenisSuratId: z.string().trim().min(1, "Pilih jenis surat terlebih dahulu."),
  keperluan: z
    .string()
    .trim()
    .min(10, "Jelaskan keperluan surat minimal 10 karakter.")
    .max(500, "Keperluan maksimal 500 karakter."),
});

export const rejectSuratSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Alasan penolakan minimal 5 karakter.")
    .max(300, "Alasan penolakan maksimal 300 karakter."),
});

export type CreateSuratInput = z.infer<typeof createSuratSchema>;
export type RejectSuratInput = z.infer<typeof rejectSuratSchema>;
