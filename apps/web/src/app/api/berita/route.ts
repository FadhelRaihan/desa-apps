import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth, requireRoles } from "@/lib/rbac";
import { createBeritaSchema } from "@/lib/validators/berita";
import {
  createBerita,
  listManageBerita,
  listPublishedBerita,
} from "@/services/berita.service";

export async function GET(request: Request) {
  try {
    const actor = await requireAuth();
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get("scope");

    if (scope === "manage") {
      const items = await listManageBerita(actor);
      return jsonSuccess(items);
    }

    const items = await listPublishedBerita();
    return jsonSuccess(items);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireRoles(["RW", "RT", "SEKRETARIS"]);
    const contentType = request.headers.get("content-type") ?? "";

    let rawBody: Record<string, unknown>;
    let thumbnailFile: File | undefined;
    let galeriFiles: File[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const rawPublished = formData.get("isPublished");
      const file = formData.get("thumbnail");

      rawBody = {
        judul: typeof formData.get("judul") === "string" ? formData.get("judul") : "",
        konten: typeof formData.get("konten") === "string" ? formData.get("konten") : "",
        isPublished: rawPublished === "true" || rawPublished === "1",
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

    const input = createBeritaSchema.parse(rawBody);
    const created = await createBerita(actor, input, {
      thumbnail: thumbnailFile,
      galeri: galeriFiles,
    });
    return jsonSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
