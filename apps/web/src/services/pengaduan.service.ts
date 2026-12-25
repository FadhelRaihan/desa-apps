import type {
  PengaduanStatus,
  PengaduanTarget,
  Prisma,
} from "@prisma/client";
import { AppError } from "@/lib/api-response";
import { decryptPii } from "@/lib/pii";
import { prisma } from "@/lib/prisma";
import type { SessionActor } from "@/lib/rbac";
import {
  dispatchPushSafely,
  sendPushToRoles,
  sendPushToUsers,
} from "@/lib/web-push";
import type {
  CreatePengaduanInput,
  RespondPengaduanInput,
} from "@/lib/validators/pengaduan";

const PENGADUAN_SELECT = {
  id: true,
  user_id: true,
  target: true,
  rt_id: true,
  judul: true,
  isi: true,
  is_anonymous: true,
  status: true,
  response_text: true,
  responded_by: true,
  responded_at: true,
  created_at: true,
  rt: {
    select: {
      id: true,
      nomor_rt: true,
    },
  },
  user: {
    select: {
      id: true,
      nama_lengkap: true,
      rt: {
        select: {
          nomor_rt: true,
        },
      },
    },
  },
  responder: {
    select: {
      id: true,
      nama_lengkap: true,
      role: true,
    },
  },
} satisfies Prisma.PengaduanSelect;

type PengaduanRow = Prisma.PengaduanGetPayload<{
  select: typeof PENGADUAN_SELECT;
}>;

export interface PengaduanAuditLogDto {
  id: string;
  reason: string | null;
  accessed_at: string;
  accessed_by: {
    id: string;
    nama_lengkap: string;
  };
}

export interface PengaduanItemDto {
  id: string;
  target: PengaduanTarget;
  rt: { id: string; nomor_rt: number } | null;
  judul: string;
  isi: string;
  is_anonymous: boolean;
  is_owner: boolean;
  is_identity_hidden: boolean;
  pelapor: {
    nama_lengkap: string;
    nomor_rt: number;
  } | null;
  status: PengaduanStatus;
  response_text: string | null;
  responded_at: string | null;
  responder: {
    id: string;
    nama_lengkap: string;
    role: string;
  } | null;
  created_at: string;
  audit_logs?: PengaduanAuditLogDto[];
}

export interface PengaduanListResult {
  myReports: PengaduanItemDto[];
  inbox: PengaduanItemDto[];
  openInboxCount: number;
}

function serializePengaduan(
  row: PengaduanRow,
  actor: SessionActor,
  auditLogs?: PengaduanAuditLogDto[]
): PengaduanItemDto {
  const isOwner = row.user_id === actor.id;
  const hideIdentity = row.is_anonymous && !isOwner;

  return {
    id: row.id,
    target: row.target,
    rt: row.rt,
    judul: row.judul,
    isi: row.isi,
    is_anonymous: row.is_anonymous,
    is_owner: isOwner,
    is_identity_hidden: hideIdentity,
    pelapor: hideIdentity
      ? null
      : {
          nama_lengkap: row.user.nama_lengkap,
          nomor_rt: row.user.rt.nomor_rt,
        },
    status: row.status,
    response_text: row.response_text,
    responded_at: row.responded_at ? row.responded_at.toISOString() : null,
    responder: row.responder,
    created_at: row.created_at.toISOString(),
    ...(auditLogs !== undefined ? { audit_logs: auditLogs } : {}),
  };
}

function assertCanAccessPengaduan(
  row: { user_id: string; target: PengaduanTarget; rt_id: string | null },
  actor: SessionActor
) {
  const isOwner = row.user_id === actor.id;
  const isRw = actor.role === "RW";
  const isRtInScope =
    actor.role === "RT" && row.target === "RT" && row.rt_id === actor.rtId;

  if (!isOwner && !isRw && !isRtInScope) {
    throw new AppError(
      403,
      "Anda tidak memiliki izin untuk mengakses pengaduan ini.",
      "FORBIDDEN"
    );
  }
}

export async function listPengaduanForActor(
  actor: SessionActor
): Promise<PengaduanListResult> {
  const myRowsPromise = prisma.pengaduan.findMany({
    where: { user_id: actor.id },
    orderBy: { created_at: "desc" },
    select: PENGADUAN_SELECT,
  });

  const inboxRowsPromise =
    actor.role === "RT"
      ? prisma.pengaduan.findMany({
          where: {
            target: "RT",
            rt_id: actor.rtId,
          },
          orderBy: [{ status: "asc" }, { created_at: "desc" }],
          select: PENGADUAN_SELECT,
        })
      : actor.role === "RW"
        ? prisma.pengaduan.findMany({
            orderBy: [{ status: "asc" }, { created_at: "desc" }],
            select: PENGADUAN_SELECT,
          })
        : Promise.resolve([] as PengaduanRow[]);

  const [myRows, inboxRows] = await Promise.all([
    myRowsPromise,
    inboxRowsPromise,
  ]);

  const openInboxCount = inboxRows.filter(
    (item) => item.status === "OPEN" || item.status === "IN_PROGRESS"
  ).length;

  return {
    myReports: myRows.map((row) => serializePengaduan(row, actor)),
    inbox: inboxRows.map((row) => serializePengaduan(row, actor)),
    openInboxCount,
  };
}

export async function getPengaduanDetail(
  id: string,
  actor: SessionActor
): Promise<PengaduanItemDto> {
  const row = await prisma.pengaduan.findUnique({
    where: { id },
    select: PENGADUAN_SELECT,
  });

  if (!row) {
    throw new AppError(404, "Pengaduan tidak ditemukan.", "NOT_FOUND");
  }

  assertCanAccessPengaduan(row, actor);

  let auditLogs: PengaduanAuditLogDto[] | undefined;
  if (actor.role === "RW") {
    const logs = await prisma.pengaduanAuditLog.findMany({
      where: { pengaduan_id: row.id },
      orderBy: { accessed_at: "desc" },
      select: {
        id: true,
        reason: true,
        accessed_at: true,
        accessed_by: {
          select: {
            id: true,
            nama_lengkap: true,
          },
        },
      },
    });
    auditLogs = logs.map((log) => ({
      id: log.id,
      reason: log.reason,
      accessed_at: log.accessed_at.toISOString(),
      accessed_by: log.accessed_by,
    }));
  }

  return serializePengaduan(row, actor, auditLogs);
}

export async function createPengaduan(
  actor: SessionActor,
  input: CreatePengaduanInput
): Promise<PengaduanItemDto> {
  const created = await prisma.pengaduan.create({
    data: {
      user_id: actor.id,
      target: input.target,
      rt_id: input.target === "RT" ? actor.rtId : null,
      judul: input.judul,
      isi: input.isi,
      is_anonymous: input.isAnonymous,
      status: "OPEN",
    },
    select: PENGADUAN_SELECT,
  });

  const senderLabel = input.isAnonymous
    ? "Warga (Anonim)"
    : created.user.nama_lengkap;
  dispatchPushSafely(() =>
    sendPushToRoles(
      [input.target],
      {
        title: "Pengaduan Warga Baru",
        body: `${senderLabel}: ${created.judul}`,
        url: `/pengaduan/${created.id}`,
        tag: `pengaduan-${created.id}`,
      },
      input.target === "RT" ? actor.rtId : undefined
    )
  );

  return serializePengaduan(created, actor);
}

export async function respondPengaduan(
  id: string,
  actor: SessionActor,
  input: RespondPengaduanInput
): Promise<PengaduanItemDto> {
  if (actor.role !== "RT" && actor.role !== "RW") {
    throw new AppError(
      403,
      "Hanya Ketua RT atau Ketua RW yang dapat menanggapi pengaduan.",
      "FORBIDDEN"
    );
  }

  const existing = await prisma.pengaduan.findUnique({
    where: { id },
    select: {
      id: true,
      target: true,
      rt_id: true,
    },
  });

  if (!existing) {
    throw new AppError(404, "Pengaduan tidak ditemukan.", "NOT_FOUND");
  }

  if (
    actor.role === "RT" &&
    (existing.target !== "RT" || existing.rt_id !== actor.rtId)
  ) {
    throw new AppError(
      403,
      "Anda hanya dapat menanggapi pengaduan yang ditujukan ke RT Anda.",
      "FORBIDDEN"
    );
  }

  const updated = await prisma.pengaduan.update({
    where: { id: existing.id },
    data: {
      status: input.status,
      response_text: input.responseText,
      responded_by: actor.id,
      responded_at: new Date(),
    },
    select: PENGADUAN_SELECT,
  });

  dispatchPushSafely(() =>
    sendPushToUsers([updated.user_id], {
      title: "Pengaduan Anda Ditanggapi",
      body: `${updated.judul} — ada pembaruan dari pengurus.`,
      url: `/pengaduan/${updated.id}`,
      tag: `pengaduan-${updated.id}`,
    })
  );

  return serializePengaduan(updated, actor);
}

export interface AuditedPelaporIdentity {
  nama_lengkap: string;
  nik: string | null;
  no_hp: string | null;
  nomor_rt: number;
  alamat_lengkap: string;
}

export async function auditPengaduanIdentity(
  id: string,
  actor: SessionActor,
  reason: string
): Promise<{
  identity: AuditedPelaporIdentity;
  auditLog: PengaduanAuditLogDto;
}> {
  if (actor.role !== "RW") {
    throw new AppError(
      403,
      "Hanya Ketua RW yang berwenang melakukan audit identitas pengadu anonim.",
      "FORBIDDEN"
    );
  }

  const existing = await prisma.pengaduan.findUnique({
    where: { id },
    select: {
      id: true,
      is_anonymous: true,
      user: {
        select: {
          nama_lengkap: true,
          nik: true,
          no_hp: true,
          rt: { select: { nomor_rt: true } },
          kk: { select: { alamat_lengkap: true } },
        },
      },
    },
  });

  if (!existing) {
    throw new AppError(404, "Pengaduan tidak ditemukan.", "NOT_FOUND");
  }

  if (!existing.is_anonymous) {
    throw new AppError(
      400,
      "Pengaduan ini tidak menggunakan mode anonim.",
      "NOT_ANONYMOUS"
    );
  }

  const log = await prisma.pengaduanAuditLog.create({
    data: {
      pengaduan_id: existing.id,
      accessed_by_user_id: actor.id,
      reason,
    },
    select: {
      id: true,
      reason: true,
      accessed_at: true,
      accessed_by: {
        select: {
          id: true,
          nama_lengkap: true,
        },
      },
    },
  });

  return {
    identity: {
      nama_lengkap: existing.user.nama_lengkap,
      nik: decryptPii(existing.user.nik),
      no_hp: decryptPii(existing.user.no_hp),
      nomor_rt: existing.user.rt.nomor_rt,
      alamat_lengkap: existing.user.kk.alamat_lengkap,
    },
    auditLog: {
      id: log.id,
      reason: log.reason,
      accessed_at: log.accessed_at.toISOString(),
      accessed_by: log.accessed_by,
    },
  };
}
