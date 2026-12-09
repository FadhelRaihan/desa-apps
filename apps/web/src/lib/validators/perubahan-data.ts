import { z } from "zod";

const nikField = z
  .string()
  .trim()
  .regex(/^\d{16}$/, "NIK harus terdiri dari tepat 16 angka.");

const namaField = z
  .string()
  .trim()
  .min(2, "Nama lengkap minimal 2 karakter.");

const jenisKelaminField = z.enum(["LAKI_LAKI", "PEREMPUAN"], {
  errorMap: () => ({ message: "Jenis kelamin wajib dipilih." }),
});

const tanggalLahirField = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal lahir wajib diisi dengan format valid.")
  .refine((value) => {
    const parsed = new Date(value);
    return !Number.isNaN(parsed.getTime()) && parsed <= new Date();
  }, "Tanggal lahir tidak boleh melebihi hari ini.");

const noHpField = z
  .string()
  .trim()
  .max(20, "Nomor HP maksimal 20 karakter.")
  .optional();

export const createPerubahanDataSchema = z.discriminatedUnion("jenis", [
  z.object({
    jenis: z.literal("EDIT_PRIBADI"),
    namaLengkap: namaField,
    nik: nikField,
    jenisKelamin: jenisKelaminField,
    tanggalLahir: tanggalLahirField,
    noHp: noHpField,
  }),
  z.object({
    jenis: z.literal("EDIT_KK"),
    noKk: z
      .string()
      .trim()
      .regex(/^\d{16}$/, "Nomor KK harus terdiri dari tepat 16 angka."),
    alamatLengkap: z
      .string()
      .trim()
      .min(5, "Alamat lengkap minimal 5 karakter."),
  }),
  z.object({
    jenis: z.literal("EDIT_ANGGOTA"),
    targetUserId: z.string().min(1, "Anggota keluarga wajib dipilih."),
    namaLengkap: namaField,
    nik: nikField,
    jenisKelamin: jenisKelaminField,
    tanggalLahir: tanggalLahirField,
    hubunganKk: z.enum(["KEPALA_KELUARGA", "ANGGOTA"]),
    noHp: noHpField,
  }),
  z.object({
    jenis: z.literal("HAPUS_ANGGOTA"),
    targetUserId: z.string().min(1, "Anggota keluarga wajib dipilih."),
    alasanHapus: z.enum(["MENINGGAL", "PINDAH"], {
      errorMap: () => ({ message: "Alasan penghapusan wajib dipilih." }),
    }),
    keterangan: z.string().trim().max(300, "Keterangan maksimal 300 karakter.").optional(),
  }),
]);

export const resolvePerubahanDataSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  rejectedReason: z.string().trim().optional(),
});

export type CreatePerubahanDataInput = z.infer<typeof createPerubahanDataSchema>;
