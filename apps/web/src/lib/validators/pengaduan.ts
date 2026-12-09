import { z } from "zod";

export const createPengaduanSchema = z.object({
  target: z.enum(["RT", "RW"], {
    message: "Pilih tujuan pengaduan (RT atau RW).",
  }),
  judul: z
    .string()
    .trim()
    .min(5, "Judul pengaduan minimal 5 karakter.")
    .max(150, "Judul pengaduan maksimal 150 karakter."),
  isi: z
    .string()
    .trim()
    .min(10, "Isi pengaduan minimal 10 karakter.")
    .max(3000, "Isi pengaduan maksimal 3.000 karakter."),
  isAnonymous: z.boolean().optional().default(false),
});

export const respondPengaduanSchema = z.object({
  status: z.enum(["IN_PROGRESS", "RESOLVED", "DISMISSED"], {
    message: "Status tanggapan tidak valid.",
  }),
  responseText: z
    .string()
    .trim()
    .min(5, "Tanggapan tertulis minimal 5 karakter.")
    .max(2000, "Tanggapan maksimal 2.000 karakter."),
});

export const auditIdentitySchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, "Alasan audit identitas wajib diisi minimal 10 karakter.")
    .max(300, "Alasan audit maksimal 300 karakter."),
});

export type CreatePengaduanInput = z.infer<typeof createPengaduanSchema>;
export type RespondPengaduanInput = z.infer<typeof respondPengaduanSchema>;
export type AuditIdentityInput = z.infer<typeof auditIdentitySchema>;
