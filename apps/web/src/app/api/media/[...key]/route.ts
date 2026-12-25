import { NextResponse } from "next/server";
import { AppError, handleApiError } from "@/lib/api-response";
import { getPublicObject } from "@/lib/minio";
import { requireAuth } from "@/lib/rbac";

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    const { key } = await context.params;
    if (!Array.isArray(key) || key.length < 2) {
      throw new AppError(400, "Path media tidak valid.", "INVALID_MEDIA_PATH");
    }

    for (const segment of key) {
      if (
        !segment ||
        segment === "." ||
        segment === ".." ||
        segment.includes("..") ||
        segment.includes("\\")
      ) {
        throw new AppError(400, "Path media tidak valid.", "INVALID_MEDIA_PATH");
      }
    }

    const objectKey = key.join("/");
    const isKeuangan = objectKey.startsWith("keuangan/");
    if (!objectKey.startsWith("berita/") && !isKeuangan) {
      throw new AppError(400, "Prefix media tidak diizinkan.", "INVALID_MEDIA_PATH");
    }

    if (isKeuangan) {
      await requireAuth();
    }

    const { buffer, contentType } = await getPublicObject(objectKey);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": "inline",
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": isKeuangan
          ? "private, max-age=300"
          : "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
