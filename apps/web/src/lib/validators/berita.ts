import { z } from "zod";

export const createBeritaSchema = z.object({
  judul: z
    .string()
    .trim()
    .min(5, "Judul berita minimal 5 karakter.")
    .max(150, "Judul berita maksimal 150 karakter."),
  konten: z
    .string()
    .trim()
    .min(20, "Isi berita minimal 20 karakter.")
    .max(10000, "Isi berita maksimal 10.000 karakter."),
  isPublished: z.boolean().optional().default(false),
});

export const updateBeritaSchema = z.object({
  judul: z
    .string()
    .trim()
    .min(5, "Judul berita minimal 5 karakter.")
    .max(150, "Judul berita maksimal 150 karakter.")
    .optional(),
  konten: z
    .string()
    .trim()
    .min(20, "Isi berita minimal 20 karakter.")
    .max(10000, "Isi berita maksimal 10.000 karakter.")
    .optional(),
  isPublished: z.boolean().optional(),
  removeThumbnail: z.boolean().optional(),
  removeGaleriUrls: z.array(z.string()).optional(),
});

export type CreateBeritaInput = z.infer<typeof createBeritaSchema>;
export type UpdateBeritaInput = z.infer<typeof updateBeritaSchema>;
