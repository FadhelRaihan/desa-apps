import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth, requireRoles } from "@/lib/rbac";
import { updateBeritaSchema } from "@/lib/validators/berita";
import {
  deleteBerita,
  getBeritaDetail,
  updateBerita,
} from "@/services/berita.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await context.params;
    const detail = await getBeritaDetail(id, actor);
    return jsonSuccess(detail);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(["RW", "RT", "SEKRETARIS"]);
    const { id } = await context.params;
    const contentType = request.headers.get("content-type") ?? "";

    let rawBody: Record<string, unknown>;
    let thumbnailFile: File | undefined;
    let galeriFiles: File[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const judul = formData.get("judul");
      const konten = formData.get("konten");
      const isPublished = formData.get("isPublished");
      const removeThumbnail = formData.get("removeThumbnail");
      const removeGaleriUrls = formData
        .getAll("removeGaleriUrls")
        .filter((entry): entry is string => typeof entry === "string" && entry.length > 0);
      const file = formData.get("thumbnail");

      rawBody = {
        ...(typeof judul === "string" ? { judul } : {}),
        ...(typeof konten === "string" ? { konten } : {}),
        ...(isPublished !== null
          ? { isPublished: isPublished === "true" || isPublished === "1" }
          : {}),
        ...(removeThumbnail !== null
          ? { removeThumbnail: removeThumbnail === "true" || removeThumbnail === "1" }
          : {}),
        ...(removeGaleriUrls.length > 0 ? { removeGaleriUrls } : {}),
      };
      if (file instanceof File && file.size > 0) {
        thumbnailFile = file;
      }
      galeriFiles = formData
        .getAll("galeri")
        .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    } else {
      rawBody = (await request.json()) as Record<string, unknown>;
    }

    const input = updateBeritaSchema.parse(rawBody);
    const updated = await updateBerita(id, actor, input, {
      thumbnail: thumbnailFile,
      galeri: galeriFiles,
    });
    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRoles(["RW", "RT", "SEKRETARIS"]);
    const { id } = await context.params;
    const result = await deleteBerita(id, actor);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
