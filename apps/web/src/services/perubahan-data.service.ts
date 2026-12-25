import type { HubunganKK, JenisKelamin, JenisPerubahanData } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { AppError } from "@/lib/api-response";
import {
  computePiiHash,
  decryptPii,
  encryptPii,
  encryptPiiNullable,
} from "@/lib/pii";
import { prisma } from "@/lib/prisma";
import { canActForRt, type SessionActor } from "@/lib/rbac";
import { revokeAllUserSessions } from "@/lib/redis";
import type { CreatePerubahanDataInput } from "@/lib/validators/perubahan-data";
import { sendPushToRoles, sendPushToUsers } from "@/lib/web-push";

const JENIS_PERUBAHAN_LABEL: Record<JenisPerubahanData, string> = {
  EDIT_PRIBADI: "Perubahan Data Pribadi",
  EDIT_KK: "Perubahan Data KK",
  EDIT_ANGGOTA: "Perubahan Data Anggota KK",
  HAPUS_ANGGOTA: "Penghapusan Anggota KK",
};

export interface MemberSnapshot {
  nama_lengkap: string;
  nik: string | null;
  jenis_kelamin: JenisKelamin | null;
  tanggal_lahir: string | null;
  hubungan_kk?: HubunganKK;
  no_hp: string | null;
}

export interface EditMemberPayload {
  before: MemberSnapshot;
  after: MemberSnapshot;
}

export interface EditKkPayload {
  before: { no_kk: string; alamat_lengkap: string };
  after: { no_kk: string; alamat_lengkap: string };
}

export interface DeleteMemberPayload {
  alasan_hapus: "MENINGGAL" | "PINDAH";
  keterangan: string | null;
  target_nama: string;
  target_nik: string | null;
  target_hubungan_kk: HubunganKK;
}

function toIsoDateOnly(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

async function applyChangeRequestPayload(
  tx: Prisma.TransactionClient,
  params: {
    jenis: JenisPerubahanData;
    kkId: string;
    targetUserId: string | null;
    payload: unknown;
    actorId: string;
    now: Date;
  }
) {
  const { jenis, kkId, targetUserId, payload, actorId, now } = params;

  if (jenis === "EDIT_PRIBADI" || jenis === "EDIT_ANGGOTA") {
    if (!targetUserId) {
      throw new AppError(400, "Target anggota tidak valid.", "INVALID_TARGET");
    }
    const parsed = payload as EditMemberPayload;
    const after = parsed.after;

    await tx.user.update({
      where: { id: targetUserId },
      data: {
        nama_lengkap: after.nama_lengkap,
        nik: encryptPiiNullable(after.nik),
        nik_hash: after.nik ? computePiiHash(after.nik) : null,
        jenis_kelamin: after.jenis_kelamin,
        tanggal_lahir: after.tanggal_lahir ? new Date(after.tanggal_lahir) : null,
        no_hp: encryptPiiNullable(after.no_hp),
        ...(jenis === "EDIT_ANGGOTA" && after.hubungan_kk
          ? { hubungan_kk: after.hubungan_kk }
          : {}),
      },
    });
  } else if (jenis === "EDIT_KK") {
    const parsed = payload as EditKkPayload;
    await tx.kartuKeluarga.update({
      where: { id: kkId },
      data: {
        no_kk: encryptPii(parsed.after.no_kk),
        no_kk_hash: computePiiHash(parsed.after.no_kk),
        alamat_lengkap: parsed.after.alamat_lengkap,
      },
    });
  } else if (jenis === "HAPUS_ANGGOTA") {
    if (!targetUserId) {
      throw new AppError(400, "Target anggota tidak valid.", "INVALID_TARGET");
    }
    const parsed = payload as DeleteMemberPayload;
    await tx.user.update({
      where: { id: targetUserId },
      data: {
        status_anggota: parsed.alasan_hapus,
        is_active: false,
        role: "WARGA",
        member_rejected_reason: parsed.keterangan,
        member_approved_by: actorId,
        member_approved_at: now,
      },
    });
  }
}

async function submitOrAutoApproveChangeRequest(params: {
  actor: SessionActor;
  requesterName: string;
  jenis: JenisPerubahanData;
  kkId: string;
  rtId: string;
  targetUserId: string | null;
  payload: unknown;
}) {
  const { actor, requesterName, jenis, kkId, rtId, targetUserId, payload } =
    params;
  const isRw = actor.role === "RW";

  if (!isRw) {
    const created = await prisma.permintaanPerubahanData.create({
      data: {
        jenis,
        kk_id: kkId,
        rt_id: rtId,
        requested_by: actor.id,
        ...(targetUserId ? { target_user_id: targetUserId } : {}),
        payload: payload as Prisma.InputJsonValue,
      },
      select: { id: true, jenis: true, status: true, created_at: true },
    });

    const pushPayload = {
      title: JENIS_PERUBAHAN_LABEL[jenis],
      body: `${requesterName} mengajukan ${JENIS_PERUBAHAN_LABEL[jenis].toLowerCase()}.`,
      url: "/warga",
      tag: `perubahan-data-${created.id}`,
    };
    void (
      actor.role === "RT"
        ? sendPushToRoles(["RW"], pushPayload)
        : sendPushToRoles(["RT"], pushPayload, rtId)
    ).catch((err) => {
      console.error("[WebPush] Gagal mengirim notif perubahan data:", err);
    });

    return created;
  }

  const now = new Date();
  const created = await prisma.$transaction(async (tx) => {
    await applyChangeRequestPayload(tx, {
      jenis,
      kkId,
      targetUserId,
      payload,
      actorId: actor.id,
      now,
    });

    return tx.permintaanPerubahanData.create({
      data: {
        jenis,
        kk_id: kkId,
        rt_id: rtId,
        requested_by: actor.id,
        ...(targetUserId ? { target_user_id: targetUserId } : {}),
        payload: payload as Prisma.InputJsonValue,
        status: "APPROVED",
        approved_by: actor.id,
        resolved_at: now,
      },
      select: { id: true, jenis: true, status: true, created_at: true },
    });
  });

  if (jenis === "HAPUS_ANGGOTA" && targetUserId) {
    await revokeAllUserSessions(targetUserId);
  }

  return created;
}

export async function createChangeRequest(
  actor: SessionActor,
  input: CreatePerubahanDataInput
) {
  const currentUser = await prisma.user.findUnique({
    where: { id: actor.id },
    select: {
      id: true,
      kk_id: true,
      rt_id: true,
      nama_lengkap: true,
      nik: true,
      jenis_kelamin: true,
      tanggal_lahir: true,
      hubungan_kk: true,
      no_hp: true,
      status_anggota: true,
      is_active: true,
      kk: {
        select: {
          id: true,
          no_kk: true,
          alamat_lengkap: true,
          status: true,
        },
      },
    },
  });

  if (
    !currentUser ||
    !currentUser.is_active ||
    currentUser.status_anggota !== "APPROVED" ||
    currentUser.kk.status !== "APPROVED"
  ) {
    throw new AppError(
      403,
      "Akun dan KK Anda harus berstatus aktif sebelum mengajukan perubahan data.",
      "ACCOUNT_NOT_ACTIVE"
    );
  }

  if (input.jenis === "EDIT_PRIBADI") {
    const normalizedNik = input.nik.trim();
    const nikHash = computePiiHash(normalizedNik);
    const [existingPending, existingNik] = await Promise.all([
      prisma.permintaanPerubahanData.findFirst({
        where: {
          target_user_id: actor.id,
          status: "PENDING_RT",
        },
        select: { id: true },
      }),
      prisma.user.findFirst({
        where: {
          id: { not: actor.id },
          OR: [{ nik_hash: nikHash }, { nik: normalizedNik }],
        },
        select: { id: true },
      }),
    ]);

    if (existingPending) {
      throw new AppError(
        409,
        "Masih ada pengajuan perubahan data untuk akun ini yang menunggu persetujuan RT.",
        "PENDING_EXISTS"
      );
    }

    if (existingNik) {
      throw new AppError(409, "NIK tersebut sudah terdaftar pada warga lain.", "NIK_EXISTS");
    }

    const payload: EditMemberPayload = {
      before: {
        nama_lengkap: currentUser.nama_lengkap,
        nik: decryptPii(currentUser.nik),
        jenis_kelamin: currentUser.jenis_kelamin,
        tanggal_lahir: toIsoDateOnly(currentUser.tanggal_lahir),
        no_hp: decryptPii(currentUser.no_hp),
      },
      after: {
        nama_lengkap: input.namaLengkap.trim(),
        nik: normalizedNik,
        jenis_kelamin: input.jenisKelamin,
        tanggal_lahir: input.tanggalLahir,
        no_hp: input.noHp?.trim() || null,
      },
    };

    return submitOrAutoApproveChangeRequest({
      actor,
      requesterName: currentUser.nama_lengkap,
      jenis: "EDIT_PRIBADI",
      kkId: currentUser.kk.id,
      rtId: currentUser.rt_id,
      targetUserId: actor.id,
      payload,
    });
  }

  if (currentUser.hubungan_kk !== "KEPALA_KELUARGA") {
    throw new AppError(
      403,
      "Hanya Kepala Keluarga yang dapat mengubah data KK atau anggota keluarga.",
      "FORBIDDEN"
    );
  }

  if (input.jenis === "EDIT_KK") {
    const normalizedNoKk = input.noKk.trim();
    const noKkHash = computePiiHash(normalizedNoKk);
    const [existingPending, existingNoKk] = await Promise.all([
      prisma.permintaanPerubahanData.findFirst({
        where: {
          kk_id: currentUser.kk.id,
          jenis: "EDIT_KK",
          status: "PENDING_RT",
        },
        select: { id: true },
      }),
      prisma.kartuKeluarga.findFirst({
        where: {
          id: { not: currentUser.kk.id },
          OR: [{ no_kk_hash: noKkHash }, { no_kk: normalizedNoKk }],
        },
        select: { id: true },
      }),
    ]);

    if (existingPending) {
      throw new AppError(
        409,
        "Pengajuan perubahan data KK sebelumnya masih menunggu persetujuan RT.",
        "PENDING_EXISTS"
      );
    }

    if (existingNoKk) {
      throw new AppError(409, "Nomor KK tersebut sudah terdaftar pada KK lain.", "KK_EXISTS");
    }

    const payload: EditKkPayload = {
      before: {
        no_kk: decryptPii(currentUser.kk.no_kk) ?? currentUser.kk.no_kk,
        alamat_lengkap: currentUser.kk.alamat_lengkap,
      },
      after: {
        no_kk: normalizedNoKk,
        alamat_lengkap: input.alamatLengkap.trim(),
      },
    };

    return submitOrAutoApproveChangeRequest({
      actor,
      requesterName: currentUser.nama_lengkap,
      jenis: "EDIT_KK",
      kkId: currentUser.kk.id,
      rtId: currentUser.rt_id,
      targetUserId: null,
      payload,
    });
  }

  // EDIT_ANGGOTA or HAPUS_ANGGOTA
  const targetUser = await prisma.user.findUnique({
    where: { id: input.targetUserId },
    select: {
      id: true,
      kk_id: true,
      nama_lengkap: true,
      nik: true,
      jenis_kelamin: true,
      tanggal_lahir: true,
      hubungan_kk: true,
      no_hp: true,
      role: true,
      status_anggota: true,
    },
  });

  if (!targetUser || targetUser.kk_id !== currentUser.kk.id) {
    throw new AppError(
      404,
      "Anggota keluarga tidak ditemukan di dalam KK Anda.",
      "MEMBER_NOT_FOUND"
    );
  }

  if (targetUser.status_anggota !== "APPROVED") {
    throw new AppError(
      400,
      "Hanya anggota keluarga berstatus aktif yang dapat diubah atau dihapus.",
      "MEMBER_NOT_APPROVED"
    );
  }

  const existingPendingForTarget = await prisma.permintaanPerubahanData.findFirst({
    where: {
      target_user_id: targetUser.id,
      status: "PENDING_RT",
    },
    select: { id: true },
  });

  if (existingPendingForTarget) {
    throw new AppError(
      409,
      "Masih ada pengajuan perubahan untuk anggota ini yang menunggu persetujuan RT.",
      "PENDING_EXISTS"
    );
  }

  if (input.jenis === "EDIT_ANGGOTA") {
    const normalizedNik = input.nik.trim();
    const nikHash = computePiiHash(normalizedNik);
    const existingNik = await prisma.user.findFirst({
      where: {
        id: { not: targetUser.id },
        OR: [{ nik_hash: nikHash }, { nik: normalizedNik }],
      },
      select: { id: true },
    });

    if (existingNik) {
      throw new AppError(409, "NIK tersebut sudah terdaftar pada warga lain.", "NIK_EXISTS");
    }

    const payload: EditMemberPayload = {
      before: {
        nama_lengkap: targetUser.nama_lengkap,
        nik: decryptPii(targetUser.nik),
        jenis_kelamin: targetUser.jenis_kelamin,
        tanggal_lahir: toIsoDateOnly(targetUser.tanggal_lahir),
        hubungan_kk: targetUser.hubungan_kk,
        no_hp: decryptPii(targetUser.no_hp),
      },
      after: {
        nama_lengkap: input.namaLengkap.trim(),
        nik: normalizedNik,
        jenis_kelamin: input.jenisKelamin,
        tanggal_lahir: input.tanggalLahir,
        hubungan_kk: input.hubunganKk,
        no_hp: input.noHp?.trim() || null,
      },
    };

    return submitOrAutoApproveChangeRequest({
      actor,
      requesterName: currentUser.nama_lengkap,
      jenis: "EDIT_ANGGOTA",
      kkId: currentUser.kk.id,
      rtId: currentUser.rt_id,
      targetUserId: targetUser.id,
      payload,
    });
  }

  // HAPUS_ANGGOTA
  if (targetUser.id === actor.id) {
    throw new AppError(
      400,
      "Anda tidak dapat menghapus akun Kepala Keluarga yang sedang aktif.",
      "CANNOT_REMOVE_SELF"
    );
  }

  if (targetUser.role === "RW") {
    throw new AppError(
      400,
      "Akun Ketua RW tidak dapat dihapus melalui menu ini.",
      "PROTECTED_ROLE"
    );
  }

  const deletePayload: DeleteMemberPayload = {
    alasan_hapus: input.alasanHapus,
    keterangan: input.keterangan?.trim() || null,
    target_nama: targetUser.nama_lengkap,
    target_nik: decryptPii(targetUser.nik),
    target_hubungan_kk: targetUser.hubungan_kk,
  };

  return submitOrAutoApproveChangeRequest({
    actor,
    requesterName: currentUser.nama_lengkap,
    jenis: "HAPUS_ANGGOTA",
    kkId: currentUser.kk.id,
    rtId: currentUser.rt_id,
    targetUserId: targetUser.id,
    payload: deletePayload,
  });
}

export async function listMyChangeRequests(actor: SessionActor) {
  const currentUser = await prisma.user.findUnique({
    where: { id: actor.id },
    select: { hubungan_kk: true },
  });

  const isKepala = currentUser?.hubungan_kk === "KEPALA_KELUARGA";

  return prisma.permintaanPerubahanData.findMany({
    where: isKepala
      ? { kk_id: actor.kkId }
      : {
          OR: [{ requested_by: actor.id }, { target_user_id: actor.id }],
        },
    orderBy: [{ status: "asc" }, { created_at: "desc" }],
    take: 20,
    select: {
      id: true,
      jenis: true,
      status: true,
      payload: true,
      rejected_reason: true,
      created_at: true,
      resolved_at: true,
      target_user: { select: { id: true, nama_lengkap: true } },
    },
  });
}

export async function listChangeRequestsForApprover(actor: SessionActor) {
  if (actor.role !== "RT" && actor.role !== "RW") {
    throw new AppError(
      403,
      "Anda tidak memiliki izin melihat daftar perubahan data.",
      "FORBIDDEN"
    );
  }

  const rows = await prisma.permintaanPerubahanData.findMany({
    where:
      actor.role === "RT"
        ? {
            rt_id: actor.rtId,
            requested_by: { not: actor.id },
            kk_id: { not: actor.kkId },
            OR: [{ status: "PENDING_RT" }, { approved_by: actor.id }],
          }
        : {
            OR: [{ status: "PENDING_RT" }, { approved_by: actor.id }],
          },
    orderBy: [{ status: "asc" }, { created_at: "desc" }],
    select: {
      id: true,
      jenis: true,
      status: true,
      payload: true,
      rejected_reason: true,
      created_at: true,
      resolved_at: true,
      rt: { select: { id: true, nomor_rt: true } },
      kk: { select: { id: true, no_kk: true, alamat_lengkap: true } },
      requester: { select: { id: true, nama_lengkap: true } },
      target_user: { select: { id: true, nama_lengkap: true } },
    },
  });

  return rows.map((row) => ({
    ...row,
    kk: {
      ...row.kk,
      no_kk: decryptPii(row.kk.no_kk) ?? row.kk.no_kk,
    },
  }));
}

export async function resolveChangeRequest(
  requestId: string,
  decision: "APPROVE" | "REJECT",
  actor: SessionActor,
  rejectedReason?: string
) {
  const request = await prisma.permintaanPerubahanData.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      jenis: true,
      kk_id: true,
      rt_id: true,
      requested_by: true,
      target_user_id: true,
      payload: true,
      status: true,
    },
  });

  if (!request) {
    throw new AppError(
      404,
      "Permintaan perubahan data tidak ditemukan.",
      "REQUEST_NOT_FOUND"
    );
  }

  if (
    actor.role === "RT" &&
    (request.requested_by === actor.id || request.kk_id === actor.kkId)
  ) {
    throw new AppError(
      403,
      "Pengajuan perubahan data milik Ketua RT hanya dapat diproses oleh Ketua RW.",
      "SELF_APPROVAL_FORBIDDEN"
    );
  }

  if (!canActForRt(actor, request.rt_id)) {
    throw new AppError(
      403,
      "Anda hanya dapat memproses perubahan data di wilayah RT Anda.",
      "FORBIDDEN"
    );
  }

  if (request.status !== "PENDING_RT") {
    throw new AppError(
      400,
      "Permintaan perubahan data ini sudah diproses sebelumnya.",
      "ALREADY_RESOLVED"
    );
  }

  const now = new Date();

  if (decision === "REJECT") {
    if (!rejectedReason || rejectedReason.trim().length < 3) {
      throw new AppError(
        400,
        "Alasan penolakan wajib diisi minimal 3 karakter.",
        "REASON_REQUIRED"
      );
    }

    const rejected = await prisma.permintaanPerubahanData.update({
      where: { id: requestId },
      data: {
        status: "REJECTED",
        approved_by: actor.id,
        rejected_reason: rejectedReason.trim(),
        resolved_at: now,
      },
      select: { id: true, status: true, rejected_reason: true, resolved_at: true },
    });

    void sendPushToUsers([request.requested_by], {
      title: `${JENIS_PERUBAHAN_LABEL[request.jenis]} Ditolak`,
      body: `Pengajuan Anda ditolak: ${rejectedReason.trim()}`,
      url: request.jenis === "EDIT_PRIBADI" ? "/profil" : "/profil/keluarga",
      tag: `perubahan-data-status-${request.id}`,
    }).catch((err) => {
      console.error("[WebPush] Gagal mengirim notif tolak perubahan data:", err);
    });

    return rejected;
  }

  const result = await prisma.$transaction(async (tx) => {
    await applyChangeRequestPayload(tx, {
      jenis: request.jenis,
      kkId: request.kk_id,
      targetUserId: request.target_user_id,
      payload: request.payload,
      actorId: actor.id,
      now,
    });

    return tx.permintaanPerubahanData.update({
      where: { id: requestId },
      data: {
        status: "APPROVED",
        approved_by: actor.id,
        resolved_at: now,
      },
      select: { id: true, status: true, resolved_at: true },
    });
  });

  if (request.jenis === "HAPUS_ANGGOTA" && request.target_user_id) {
    await revokeAllUserSessions(request.target_user_id);
  }

  void sendPushToUsers([request.requested_by], {
    title: `${JENIS_PERUBAHAN_LABEL[request.jenis]} Disetujui`,
    body: `Pengajuan ${JENIS_PERUBAHAN_LABEL[request.jenis].toLowerCase()} Anda telah disetujui.`,
    url: request.jenis === "EDIT_PRIBADI" ? "/profil" : "/profil/keluarga",
    tag: `perubahan-data-status-${request.id}`,
  }).catch((err) => {
    console.error("[WebPush] Gagal mengirim notif setuju perubahan data:", err);
  });

  return result;
}
