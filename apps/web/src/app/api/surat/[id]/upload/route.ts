import { AppError, handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireRoles } from "@/lib/rbac";
import { uploadSuratSelesai } from "@/services/surat.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(["SEKRETARIS"]);
    const { id } = await context.params;
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new AppError(
        400,
        "Pilih berkas surat terlebih dahulu.",
        "FILE_REQUIRED"
      );
    }

    const updated = await uploadSuratSelesai(id, file, actor);
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
