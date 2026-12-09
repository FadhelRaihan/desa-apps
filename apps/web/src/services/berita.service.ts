import type { Prisma, Role } from "@prisma/client";
import { AppError } from "@/lib/api-response";
import {
  deletePublicObject,
  toPublicMediaUrl,
  uploadPublicObject,
  validateUploadedImage,
} from "@/lib/minio";
import { prisma } from "@/lib/prisma";
import type { SessionActor } from "@/lib/rbac";
import {
  dispatchPushSafely,
  sendPushToAllActiveWarga,
} from "@/lib/web-push";
import type {
  CreateBeritaInput,
  UpdateBeritaInput,
} from "@/lib/validators/berita";

export const MAX_GALERI_PHOTOS = 5;

const BERITA_SELECT = {
  id: true,
  judul: true,
  konten: true,
  thumbnail_url: true,
  galeri_urls: true,
  author_id: true,
  is_published: true,
  published_at: true,
  created_at: true,
  author: {
    select: {
      id: true,
      nama_lengkap: true,
      role: true,
    },
  },
} satisfies Prisma.BeritaSelect;

type BeritaRow = Prisma.BeritaGetPayload<{
  select: typeof BERITA_SELECT;
}>;

export interface BeritaItemDto {
  id: string;
  judul: string;
  konten: string;
  thumbnail_url: string | null;
  galeri_urls: string[];
  author_id: string;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
  author: {
    id: string;
    nama_lengkap: string;
    role: Role;
  };
  can_edit?: boolean;
}

const BERITA_MANAGER_ROLES = new Set<Role>(["RW", "RT", "SEKRETARIS"]);

function assertCanManageBerita(actor: SessionActor) {
  if (!BERITA_MANAGER_ROLES.has(actor.role)) {
    throw new AppError(
      403,
      "Hanya Ketua RW, Ketua RT, atau Sekretaris yang dapat mengelola berita.",
      "FORBIDDEN"
    );
  }
}

function serializeBerita(row: BeritaRow, actor?: SessionActor): BeritaItemDto {
  return {
    id: row.id,
    judul: row.judul,
    konten: row.konten,
    thumbnail_url: toPublicMediaUrl(row.thumbnail_url),
    galeri_urls: row.galeri_urls
      .map((key) => toPublicMediaUrl(key))
      .filter((url): url is string => Boolean(url)),
    author_id: row.author_id,
    is_published: row.is_published,
    published_at: row.published_at ? row.published_at.toISOString() : null,
    created_at: row.created_at.toISOString(),
    author: row.author,
    ...(actor
      ? { can_edit: actor.role === "RW" || row.author_id === actor.id }
      : {}),
  };
}

export async function listPublishedBerita(): Promise<BeritaItemDto[]> {
  const rows = await prisma.berita.findMany({
    where: { is_published: true },
    orderBy: [{ published_at: "desc" }, { created_at: "desc" }],
    select: BERITA_SELECT,
  });

  return rows.map((row) => serializeBerita(row));
}

export async function listManageBerita(
  actor: SessionActor
): Promise<BeritaItemDto[]> {
  assertCanManageBerita(actor);

  const rows = await prisma.berita.findMany({
    where:
      actor.role === "RW"
        ? undefined
        : {
            OR: [{ author_id: actor.id }, { is_published: true }],
          },
    orderBy: [{ is_published: "asc" }, { created_at: "desc" }],
    select: BERITA_SELECT,
  });

  return rows.map((row) => serializeBerita(row, actor));
}

export async function getBeritaDetail(
  id: string,
  actor: SessionActor
): Promise<BeritaItemDto> {
  const row = await prisma.berita.findUnique({
    where: { id },
    select: BERITA_SELECT,
  });

  if (!row) {
    throw new AppError(404, "Berita tidak ditemukan.", "NOT_FOUND");
  }

  if (!row.is_published && actor.role !== "RW" && row.author_id !== actor.id) {
    throw new AppError(404, "Berita tidak ditemukan.", "NOT_FOUND");
  }

  return serializeBerita(row, actor);
}

async function uploadBeritaImage(
  file: File,
  prefix: "thumbnail" | "galeri"
): Promise<string> {
  const validated = await validateUploadedImage(file);
  const rand = Math.random().toString(36).slice(2, 8);
  const objectKey = `berita/${prefix}-${Date.now()}-${rand}.${validated.ext}`;

  await uploadPublicObject({
    key: objectKey,
    body: validated.buffer,
    contentType: validated.contentType,
  });

  return objectKey;
}

export interface BeritaImageFiles {
  thumbnail?: File;
  galeri?: File[];
}

export async function createBerita(
  actor: SessionActor,
  input: CreateBeritaInput,
  files?: BeritaImageFiles
): Promise<BeritaItemDto> {
  assertCanManageBerita(actor);

  const galeriFiles = (files?.galeri ?? []).filter((f) => f.size > 0);
  if (galeriFiles.length > MAX_GALERI_PHOTOS) {
    throw new AppError(
      400,
      `Maksimal ${MAX_GALERI_PHOTOS} foto isi berita.`,
      "TOO_MANY_FILES"
    );
  }

  const [thumbnailKey, galeriKeys] = await Promise.all([
    files?.thumbnail && files.thumbnail.size > 0
      ? uploadBeritaImage(files.thumbnail, "thumbnail")
      : Promise.resolve(null),
    Promise.all(galeriFiles.map((file) => uploadBeritaImage(file, "galeri"))),
  ]);

  const created = await prisma.berita.create({
    data: {
      judul: input.judul,
      konten: input.konten,
      thumbnail_url: thumbnailKey,
      galeri_urls: galeriKeys,
      author_id: actor.id,
      is_published: input.isPublished,
      published_at: input.isPublished ? new Date() : null,
    },
    select: BERITA_SELECT,
  });

  if (created.is_published) {
    dispatchPushSafely(() =>
      sendPushToAllActiveWarga({
        title: "Berita Baru RW",
        body: created.judul,
        url: `/berita/${created.id}`,
        tag: `berita-${created.id}`,
      })
    );
  }

  return serializeBerita(created, actor);
}

export async function updateBerita(
  id: string,
  actor: SessionActor,
  input: UpdateBeritaInput,
  files?: BeritaImageFiles
): Promise<BeritaItemDto> {
  assertCanManageBerita(actor);

  const existing = await prisma.berita.findUnique({
    where: { id },
    select: {
      id: true,
      author_id: true,
      thumbnail_url: true,
      galeri_urls: true,
      is_published: true,
      published_at: true,
    },
  });

  if (!existing) {
    throw new AppError(404, "Berita tidak ditemukan.", "NOT_FOUND");
  }

  if (actor.role !== "RW" && existing.author_id !== actor.id) {
    throw new AppError(
      403,
      "Anda hanya dapat mengubah berita yang Anda tulis sendiri.",
      "FORBIDDEN"
    );
  }

  let nextThumbnailKey: string | null | undefined = undefined;
  const keysToDelete: string[] = [];

  if (files?.thumbnail && files.thumbnail.size > 0) {
    nextThumbnailKey = await uploadBeritaImage(files.thumbnail, "thumbnail");
    if (existing.thumbnail_url) {
      keysToDelete.push(existing.thumbnail_url);
    }
  } else if (input.removeThumbnail) {
    nextThumbnailKey = null;
    if (existing.thumbnail_url) {
      keysToDelete.push(existing.thumbnail_url);
    }
  }

  const removeSet = new Set(input.removeGaleriUrls ?? []);
  const remainingGaleriKeys: string[] = [];
  for (const key of existing.galeri_urls) {
    const publicUrl = toPublicMediaUrl(key);
    if (removeSet.has(key) || (publicUrl && removeSet.has(publicUrl))) {
      keysToDelete.push(key);
    } else {
      remainingGaleriKeys.push(key);
    }
  }

  const newGaleriFiles = (files?.galeri ?? []).filter((f) => f.size > 0);
  if (remainingGaleriKeys.length + newGaleriFiles.length > MAX_GALERI_PHOTOS) {
    throw new AppError(
      400,
      `Total foto isi berita maksimal ${MAX_GALERI_PHOTOS} foto.`,
      "TOO_MANY_FILES"
    );
  }

  const uploadedGaleriKeys = await Promise.all(
    newGaleriFiles.map((file) => uploadBeritaImage(file, "galeri"))
  );
  const nextGaleriKeys = [...remainingGaleriKeys, ...uploadedGaleriKeys];

  const shouldSetPublishedAt =
    input.isPublished === true && !existing.is_published && !existing.published_at;

  const updated = await prisma.berita.update({
    where: { id: existing.id },
    data: {
      ...(input.judul !== undefined ? { judul: input.judul } : {}),
      ...(input.konten !== undefined ? { konten: input.konten } : {}),
      ...(nextThumbnailKey !== undefined
        ? { thumbnail_url: nextThumbnailKey }
        : {}),
      galeri_urls: nextGaleriKeys,
      ...(input.isPublished !== undefined
        ? { is_published: input.isPublished }
        : {}),
      ...(shouldSetPublishedAt ? { published_at: new Date() } : {}),
    },
    select: BERITA_SELECT,
  });

  if (keysToDelete.length > 0) {
    await Promise.all(keysToDelete.map((key) => deletePublicObject(key)));
  }

  if (input.isPublished === true && !existing.is_published) {
    dispatchPushSafely(() =>
      sendPushToAllActiveWarga({
        title: "Berita Baru RW",
        body: updated.judul,
        url: `/berita/${updated.id}`,
        tag: `berita-${updated.id}`,
      })
    );
  }

  return serializeBerita(updated, actor);
}

export async function deleteBerita(
  id: string,
  actor: SessionActor
): Promise<{ deleted: true }> {
  assertCanManageBerita(actor);

  const existing = await prisma.berita.findUnique({
    where: { id },
    select: {
      id: true,
      author_id: true,
      thumbnail_url: true,
      galeri_urls: true,
    },
  });

  if (!existing) {
    throw new AppError(404, "Berita tidak ditemukan.", "NOT_FOUND");
  }

  if (actor.role !== "RW" && existing.author_id !== actor.id) {
    throw new AppError(
      403,
      "Anda hanya dapat menghapus berita yang Anda tulis sendiri.",
      "FORBIDDEN"
    );
  }

  await prisma.berita.delete({ where: { id: existing.id } });

  const keysToDelete = [
    ...(existing.thumbnail_url ? [existing.thumbnail_url] : []),
    ...existing.galeri_urls,
  ];
  if (keysToDelete.length > 0) {
    await Promise.all(keysToDelete.map((key) => deletePublicObject(key)));
  }

  return { deleted: true };
}
