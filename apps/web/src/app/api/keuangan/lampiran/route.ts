import { AppError, handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { uploadLampiranSchema } from "@/lib/validators/keuangan";
import { uploadLampiranKeuangan } from "@/services/keuangan.service";

export async function POST(request: Request) {
  try {
    const actor = await requireRoles(["BENDAHARA"]);
    const formData = await request.formData();

    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError(
        400,
        "Pilih berkas lampiran keuangan (PDF, JPG, atau PNG) terlebih dahulu.",
        "FILE_REQUIRED"
      );
    }

    const rawJudul = formData.get("judul");
    const parsed = uploadLampiranSchema.parse({
      bulan: formData.get("bulan"),
      tahun: formData.get("tahun"),
      judul:
        typeof rawJudul === "string" && rawJudul.trim().length > 0
          ? rawJudul
          : undefined,
    });

    const saved = await uploadLampiranKeuangan(actor, {
      bulan: parsed.bulan,
      tahun: parsed.tahun,
      judul: parsed.judul,
      file,
    });

    return jsonSuccess(saved, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
