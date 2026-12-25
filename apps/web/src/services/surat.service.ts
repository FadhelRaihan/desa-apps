import type { Prisma, SuratStatus } from "@prisma/client";
import { AppError } from "@/lib/api-response";
import {
  getPrivateObject,
  uploadPrivateObject,
  validateUploadedDocument,
} from "@/lib/minio";
import { decryptPii } from "@/lib/pii";
import { prisma } from "@/lib/prisma";
import { canActForRt, type SessionActor } from "@/lib/rbac";
import {
  dispatchPushSafely,
  sendPushToRoles,
  sendPushToUsers,
} from "@/lib/web-push";

const SURAT_SELECT = {
  id: true,
  user_id: true,
  jenis_surat_id: true,
  keperluan: true,
  status: true,
  rejected_reason: true,
  rt_approved_by: true,
  rt_approved_at: true,
  rw_approved_by: true,
  rw_approved_at: true,
  file_surat_url: true,
  sekretaris_uploaded_by: true,
  sekretaris_uploaded_at: true,
  created_at: true,
  updated_at: true,
  jenis_surat: {
    select: {
      id: true,
      nama: true,
      deskripsi: true,
    },
  },
  user: {
    select: {
      id: true,
      nama_lengkap: true,
      nik: true,
      no_hp: true,
      rt_id: true,
      rt: {
        select: {
          id: true,
          nomor_rt: true,
        },
      },
      kk: {
        select: {
          id: true,
          no_kk: true,
          alamat_lengkap: true,
        },
      },
    },
  },
  rt_approver: {
    select: {
      id: true,
      nama_lengkap: true,
    },
  },
  rw_approver: {
    select: {
      id: true,
      nama_lengkap: true,
    },
  },
  sekretaris_uploader: {
    select: {
      id: true,
      nama_lengkap: true,
    },
  },
} satisfies Prisma.PengajuanSuratSelect;

type SuratRow = Prisma.PengajuanSuratGetPayload<{
  select: typeof SURAT_SELECT;
}>;

export interface JenisSuratOption {
  id: string;
  nama: string;
  deskripsi: string;
}

export interface SuratItemDto {
  id: string;
  user_id: string;
  jenis_surat_id: string;
  keperluan: string;
  status: SuratStatus;
  rejected_reason: string | null;
  rt_approved_by: string | null;
  rt_approved_at: string | null;
  rw_approved_by: string | null;
  rw_approved_at: string | null;
  has_file: boolean;
  sekretaris_uploaded_by: string | null;
  sekretaris_uploaded_at: string | null;
  created_at: string;
  updated_at: string;
  jenis_surat: {
    id: string;
    nama: string;
    deskripsi: string;
  };
  user: {
    id: string;
    nama_lengkap: string;
    nik: string | null;
    no_hp: string | null;
    rt_id: string;
    rt: {
      id: string;
      nomor_rt: number;
    };
    kk: {
      id: string;
      no_kk: string;
      alamat_lengkap: string;
    };
  };
  rt_approver: {
    id: string;
    nama_lengkap: string;
  } | null;
  rw_approver: {
    id: string;
    nama_lengkap: string;
  } | null;
  sekretaris_uploader: {
    id: string;
    nama_lengkap: string;
  } | null;
}

export interface SuratListResult {
  myRequests: SuratItemDto[];
  actionQueue: SuratItemDto[];
  pendingActionCount: number;
}

function serializeSurat(row: SuratRow): SuratItemDto {
  return {
    id: row.id,
    user_id: row.user_id,
    jenis_surat_id: row.jenis_surat_id,
    keperluan: row.keperluan,
    status: row.status,
    rejected_reason: row.rejected_reason,
    rt_approved_by: row.rt_approved_by,
    rt_approved_at: row.rt_approved_at ? row.rt_approved_at.toISOString() : null,
    rw_approved_by: row.rw_approved_by,
    rw_approved_at: row.rw_approved_at ? row.rw_approved_at.toISOString() : null,
    has_file: Boolean(row.file_surat_url),
    sekretaris_uploaded_by: row.sekretaris_uploaded_by,
    sekretaris_uploaded_at: row.sekretaris_uploaded_at
      ? row.sekretaris_uploaded_at.toISOString()
      : null,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
    jenis_surat: row.jenis_surat,
    user: {
      ...row.user,
      nik: decryptPii(row.user.nik),
      no_hp: decryptPii(row.user.no_hp),
      kk: {
        ...row.user.kk,
        no_kk: decryptPii(row.user.kk.no_kk) ?? row.user.kk.no_kk,
      },
    },
    rt_approver: row.rt_approver,
    rw_approver: row.rw_approver,
    sekretaris_uploader: row.sekretaris_uploader,
  };
}

function toSafeFileSlug(value: string, fallback: string): string {
  const cleaned = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned.slice(0, 40) || fallback;
}

function sortByPriority(
  rows: SuratRow[],
  priorityStatuses: SuratStatus[]
): SuratRow[] {
  const rankMap = new Map<SuratStatus, number>();
  priorityStatuses.forEach((status, index) => rankMap.set(status, index));

  return [...rows].sort((a, b) => {
    const rankA = rankMap.get(a.status) ?? 99;
    const rankB = rankMap.get(b.status) ?? 99;
    if (rankA !== rankB) {
      return rankA - rankB;
    }
    return b.created_at.getTime() - a.created_at.getTime();
  });
}

export async function listActiveJenisSurat(): Promise<JenisSuratOption[]> {
  return prisma.jenisSurat.findMany({
    where: { is_active: true },
    orderBy: { nama: "asc" },
    select: {
      id: true,
      nama: true,
      deskripsi: true,
    },
  });
}

export async function listSuratForActor(
  actor: SessionActor
): Promise<SuratListResult> {
  const myRows = await prisma.pengajuanSurat.findMany({
    where: { user_id: actor.id },
    orderBy: { created_at: "desc" },
    select: SURAT_SELECT,
  });

  let queueRows: SuratRow[] = [];
  let pendingActionCount = 0;

  if (actor.role === "RT") {
    const rows = await prisma.pengajuanSurat.findMany({
      where: {
        user: {
          rt_id: actor.rtId,
        },
      },
      orderBy: { created_at: "desc" },
      select: SURAT_SELECT,
    });
    queueRows = sortByPriority(rows, ["PENDING_RT"]);
    pendingActionCount = queueRows.filter((item) => item.status === "PENDING_RT").length;
  } else if (actor.role === "RW") {
    const rows = await prisma.pengajuanSurat.findMany({
      orderBy: { created_at: "desc" },
      select: SURAT_SELECT,
    });
    queueRows = sortByPriority(rows, ["APPROVED_RT", "PENDING_RT"]);
    pendingActionCount = queueRows.filter(
      (item) => item.status === "APPROVED_RT" || item.status === "PENDING_RT"
    ).length;
  } else if (actor.role === "SEKRETARIS") {
    const rows = await prisma.pengajuanSurat.findMany({
      where: {
        status: {
          in: ["APPROVED_RW", "COMPLETED"],
        },
      },
      orderBy: { updated_at: "desc" },
      select: SURAT_SELECT,
    });
    queueRows = sortByPriority(rows, ["APPROVED_RW"]);
    pendingActionCount = queueRows.filter((item) => item.status === "APPROVED_RW").length;
  }

  return {
    myRequests: myRows.map(serializeSurat),
    actionQueue: queueRows.map(serializeSurat),
    pendingActionCount,
  };
}

export async function getSuratDetail(
  suratId: string,
  actor: SessionActor
): Promise<SuratItemDto> {
  const row = await prisma.pengajuanSurat.findUnique({
    where: { id: suratId },
    select: SURAT_SELECT,
  });

  if (!row) {
    throw new AppError(404, "Pengajuan surat tidak ditemukan.", "NOT_FOUND");
  }

  const isOwner = row.user_id === actor.id;
  const isRw = actor.role === "RW";
  const isRtInScope = actor.role === "RT" && row.user.rt_id === actor.rtId;
  const isSekretarisInScope =
    actor.role === "SEKRETARIS" &&
    (row.status === "APPROVED_RW" || row.status === "COMPLETED");

  if (!isOwner && !isRw && !isRtInScope && !isSekretarisInScope) {
    throw new AppError(
      403,
      "Anda tidak memiliki izin untuk melihat pengajuan surat ini.",
      "FORBIDDEN"
    );
  }

  return serializeSurat(row);
}

export async function createPengajuanSurat(
  actor: SessionActor,
  input: { jenisSuratId: string; keperluan: string }
): Promise<SuratItemDto> {
  const jenisSurat = await prisma.jenisSurat.findFirst({
    where: {
      id: input.jenisSuratId,
      is_active: true,
    },
    select: { id: true },
  });

  if (!jenisSurat) {
    throw new AppError(
      404,
      "Jenis surat yang dipilih tidak ditemukan atau sedang nonaktif.",
      "JENIS_SURAT_NOT_FOUND"
    );
  }

  const created = await prisma.pengajuanSurat.create({
    data: {
      user_id: actor.id,
      jenis_surat_id: jenisSurat.id,
      keperluan: input.keperluan,
      status: "PENDING_RT",
    },
    select: SURAT_SELECT,
  });

  dispatchPushSafely(() =>
    sendPushToRoles(
      ["RT"],
      {
        title: "Pengajuan Surat Baru",
        body: `${created.user.nama_lengkap} mengajukan ${created.jenis_surat.nama}.`,
        url: `/surat/${created.id}`,
        tag: `surat-${created.id}`,
      },
      created.user.rt_id
    )
  );

  return serializeSurat(created);
}

export async function approveSuratRt(
  suratId: string,
  actor: SessionActor
): Promise<SuratItemDto> {
  if (actor.role !== "RT" && actor.role !== "RW") {
    throw new AppError(
      403,
      "Hanya Ketua RT atau Ketua RW yang dapat menyetujui tahap RT.",
      "FORBIDDEN"
    );
  }

  const existing = await prisma.pengajuanSurat.findUnique({
    where: { id: suratId },
    select: {
      id: true,
      status: true,
      user: { select: { rt_id: true } },
    },
  });

  if (!existing) {
    throw new AppError(404, "Pengajuan surat tidak ditemukan.", "NOT_FOUND");
  }

  if (!canActForRt(actor, existing.user.rt_id)) {
    throw new AppError(
      403,
      "Anda hanya dapat memproses surat dari warga di RT Anda.",
      "FORBIDDEN"
    );
  }

  if (existing.status !== "PENDING_RT") {
    throw new AppError(
      409,
      "Pengajuan surat ini tidak berada pada status Menunggu RT.",
      "INVALID_STATUS_TRANSITION"
    );
  }

  const updated = await prisma.pengajuanSurat.update({
    where: { id: existing.id },
    data: {
      status: "APPROVED_RT",
      rt_approved_by: actor.id,
      rt_approved_at: new Date(),
    },
    select: SURAT_SELECT,
  });

  dispatchPushSafely(async () => {
    await Promise.all([
      sendPushToRoles(["RW"], {
        title: "Surat Menunggu Persetujuan RW",
        body: `${updated.jenis_surat.nama} an. ${updated.user.nama_lengkap}.`,
        url: `/surat/${updated.id}`,
        tag: `surat-${updated.id}`,
      }),
      sendPushToUsers([updated.user_id], {
        title: "Surat Disetujui Ketua RT",
        body: `${updated.jenis_surat.nama} diteruskan ke Ketua RW.`,
        url: `/surat/${updated.id}`,
        tag: `surat-${updated.id}`,
      }),
    ]);
  });

  return serializeSurat(updated);
}

export async function approveSuratRw(
  suratId: string,
  actor: SessionActor
): Promise<SuratItemDto> {
  if (actor.role !== "RW") {
    throw new AppError(
      403,
      "Hanya Ketua RW yang dapat menyetujui tahap RW.",
      "FORBIDDEN"
    );
  }

  const existing = await prisma.pengajuanSurat.findUnique({
    where: { id: suratId },
    select: {
      id: true,
      status: true,
      rt_approved_by: true,
      rt_approved_at: true,
    },
  });

  if (!existing) {
    throw new AppError(404, "Pengajuan surat tidak ditemukan.", "NOT_FOUND");
  }

  if (existing.status !== "APPROVED_RT" && existing.status !== "PENDING_RT") {
    throw new AppError(
      409,
      "Pengajuan surat tidak berada pada tahap persetujuan RW.",
      "INVALID_STATUS_TRANSITION"
    );
  }

  const now = new Date();
  const updated = await prisma.pengajuanSurat.update({
    where: { id: existing.id },
    data: {
      status: "APPROVED_RW",
      // Fallback RW bila menyetujui langsung dari PENDING_RT
      rt_approved_by: existing.rt_approved_by ?? actor.id,
      rt_approved_at: existing.rt_approved_at ?? now,
      rw_approved_by: actor.id,
      rw_approved_at: now,
    },
    select: SURAT_SELECT,
  });

  dispatchPushSafely(async () => {
    await Promise.all([
      sendPushToRoles(["SEKRETARIS"], {
        title: "Surat Siap Diterbitkan",
        body: `${updated.jenis_surat.nama} an. ${updated.user.nama_lengkap} menunggu unggah berkas.`,
        url: `/surat/${updated.id}`,
        tag: `surat-${updated.id}`,
      }),
      sendPushToUsers([updated.user_id], {
        title: "Surat Disetujui Ketua RW",
        body: `${updated.jenis_surat.nama} sedang diproses Sekretaris RW.`,
        url: `/surat/${updated.id}`,
        tag: `surat-${updated.id}`,
      }),
    ]);
  });

  return serializeSurat(updated);
}

export async function rejectSurat(
  suratId: string,
  reason: string,
  actor: SessionActor
): Promise<SuratItemDto> {
  if (actor.role !== "RT" && actor.role !== "RW") {
    throw new AppError(
      403,
      "Hanya Ketua RT atau Ketua RW yang dapat menolak pengajuan surat.",
      "FORBIDDEN"
    );
  }

  const existing = await prisma.pengajuanSurat.findUnique({
    where: { id: suratId },
    select: {
      id: true,
      status: true,
      user: { select: { rt_id: true } },
    },
  });

  if (!existing) {
    throw new AppError(404, "Pengajuan surat tidak ditemukan.", "NOT_FOUND");
  }

  if (actor.role === "RT") {
    if (!canActForRt(actor, existing.user.rt_id)) {
      throw new AppError(
        403,
        "Anda hanya dapat menolak pengajuan surat di RT Anda.",
        "FORBIDDEN"
      );
    }
    if (existing.status !== "PENDING_RT") {
      throw new AppError(
        409,
        "Pengajuan surat yang sudah diproses tidak dapat ditolak oleh RT.",
        "INVALID_STATUS_TRANSITION"
      );
    }
  } else if (existing.status !== "PENDING_RT" && existing.status !== "APPROVED_RT") {
    throw new AppError(
      409,
      "Hanya surat yang belum diterbitkan yang dapat ditolak.",
      "INVALID_STATUS_TRANSITION"
    );
  }

  const updated = await prisma.pengajuanSurat.update({
    where: { id: existing.id },
    data: {
      status: "REJECTED",
      rejected_reason: reason,
    },
    select: SURAT_SELECT,
  });

  dispatchPushSafely(() =>
    sendPushToUsers([updated.user_id], {
      title: "Pengajuan Surat Ditolak",
      body: `${updated.jenis_surat.nama}: ${reason}`,
      url: `/surat/${updated.id}`,
      tag: `surat-${updated.id}`,
    })
  );

  return serializeSurat(updated);
}

export async function uploadSuratSelesai(
  suratId: string,
  file: File,
  actor: SessionActor
): Promise<SuratItemDto> {
  if (actor.role !== "SEKRETARIS") {
    throw new AppError(
      403,
      "Hanya Sekretaris RW yang dapat mengunggah berkas surat selesai.",
      "FORBIDDEN"
    );
  }

  const existing = await prisma.pengajuanSurat.findUnique({
    where: { id: suratId },
    select: {
      id: true,
      status: true,
    },
  });

  if (!existing) {
    throw new AppError(404, "Pengajuan surat tidak ditemukan.", "NOT_FOUND");
  }

  if (existing.status !== "APPROVED_RW") {
    throw new AppError(
      409,
      "Surat harus berstatus Disetujui RW sebelum berkas dapat diunggah.",
      "INVALID_STATUS_TRANSITION"
    );
  }

  const validated = await validateUploadedDocument(file);
  const objectKey = `surat/${existing.id}/${Date.now()}.${validated.ext}`;

  await uploadPrivateObject({
    key: objectKey,
    body: validated.buffer,
    contentType: validated.contentType,
  });

  const updated = await prisma.pengajuanSurat.update({
    where: { id: existing.id },
    data: {
      file_surat_url: objectKey,
      status: "COMPLETED",
      sekretaris_uploaded_by: actor.id,
      sekretaris_uploaded_at: new Date(),
    },
    select: SURAT_SELECT,
  });

  dispatchPushSafely(() =>
    sendPushToUsers([updated.user_id], {
      title: "Surat Anda Sudah Selesai",
      body: `${updated.jenis_surat.nama} sudah selesai dan siap diunduh.`,
      url: `/surat/${updated.id}`,
      tag: `surat-${updated.id}`,
    })
  );

  return serializeSurat(updated);
}

function resolveExtensionFromKeyOrMime(key: string, contentType: string): string {
  const lowerKey = key.toLowerCase();
  if (lowerKey.endsWith(".pdf") || contentType === "application/pdf") {
    return "pdf";
  }
  if (lowerKey.endsWith(".png") || contentType === "image/png") {
    return "png";
  }
  return "jpg";
}

export async function downloadSuratFile(
  suratId: string,
  actor: SessionActor
): Promise<{
  buffer: Buffer;
  contentType: string;
  filename: string;
}> {
  const existing = await prisma.pengajuanSurat.findUnique({
    where: { id: suratId },
    select: {
      id: true,
      user_id: true,
      status: true,
      file_surat_url: true,
      jenis_surat: {
        select: { nama: true },
      },
      user: {
        select: { nama_lengkap: true },
      },
    },
  });

  if (!existing) {
    throw new AppError(404, "Pengajuan surat tidak ditemukan.", "NOT_FOUND");
  }

  const isAllowed =
    existing.user_id === actor.id ||
    actor.role === "SEKRETARIS" ||
    actor.role === "RW";

  if (!isAllowed) {
    throw new AppError(
      403,
      "Anda tidak berhak mengunduh berkas surat milik warga lain.",
      "FORBIDDEN"
    );
  }

  if (existing.status !== "COMPLETED" || !existing.file_surat_url) {
    throw new AppError(
      404,
      "Berkas surat belum tersedia untuk diunduh.",
      "FILE_NOT_FOUND"
    );
  }

  const fileData = await getPrivateObject(existing.file_surat_url);
  const ext = resolveExtensionFromKeyOrMime(
    existing.file_surat_url,
    fileData.contentType
  );
  const jenisSlug = toSafeFileSlug(existing.jenis_surat.nama, "Administrasi");
  const namaSlug = toSafeFileSlug(existing.user.nama_lengkap, "Warga");

  return {
    buffer: fileData.buffer,
    contentType: fileData.contentType,
    filename: `Surat-${jenisSlug}-${namaSlug}.${ext}`,
  };
}
