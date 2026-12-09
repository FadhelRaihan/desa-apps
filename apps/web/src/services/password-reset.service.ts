import type { ApproverRole, StatusUbahSandi } from "@prisma/client";
import bcrypt from "bcryptjs";
import { AppError } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { canActForRt, type SessionActor } from "@/lib/rbac";
import { checkRateLimit, revokeAllUserSessions } from "@/lib/redis";
import {
  dispatchPushSafely,
  sendPushToRoles,
  sendPushToUsers,
} from "@/lib/web-push";

const BCRYPT_ROUNDS = 12;
const RESET_RATE_LIMIT_MAX = 3;
const RESET_RATE_LIMIT_WINDOW_SECONDS = 15 * 60;

export async function createPasswordResetRequest(
  email: string,
  newPassword: string
) {
  const normalizedEmail = email.trim().toLowerCase();

  const allowed = await checkRateLimit(
    `rl:pwreset:${normalizedEmail}`,
    RESET_RATE_LIMIT_MAX,
    RESET_RATE_LIMIT_WINDOW_SECONDS
  );
  if (!allowed) {
    throw new AppError(
      429,
      "Terlalu banyak permintaan ubah kata sandi. Silakan tunggu 15 menit lagi.",
      "RATE_LIMITED"
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      id: true,
      nama_lengkap: true,
      rt_id: true,
      email: true,
      password_hash: true,
      role: true,
      status_anggota: true,
      is_active: true,
      kk: { select: { status: true } },
    },
  });

  if (
    !user ||
    !user.email ||
    !user.password_hash ||
    !user.is_active ||
    user.status_anggota !== "APPROVED" ||
    user.kk.status !== "APPROVED"
  ) {
    throw new AppError(
      404,
      "Akun warga aktif dengan email tersebut tidak ditemukan.",
      "USER_NOT_FOUND"
    );
  }

  if (user.role === "RW") {
    throw new AppError(
      400,
      "Perubahan kata sandi akun Ketua RW dilakukan langsung oleh Admin sistem.",
      "RW_USE_ADMIN"
    );
  }

  const existingPending = await prisma.permintaanUbahSandi.findFirst({
    where: { user_id: user.id, status: "PENDING" },
    select: { id: true },
  });

  if (existingPending) {
    throw new AppError(
      409,
      "Permintaan ubah kata sandi Anda masih menunggu persetujuan pengurus.",
      "PENDING_EXISTS"
    );
  }

  const approverRole: ApproverRole = user.role === "WARGA" ? "RT" : "RW";
  const newPasswordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

  const created = await prisma.permintaanUbahSandi.create({
    data: {
      user_id: user.id,
      new_password_hash: newPasswordHash,
      approver_role: approverRole,
      status: "PENDING",
    },
    select: {
      id: true,
      approver_role: true,
      status: true,
      created_at: true,
    },
  });

  dispatchPushSafely(() =>
    sendPushToRoles(
      [approverRole],
      {
        title: "Permintaan Ubah Kata Sandi",
        body: `${user.nama_lengkap} mengajukan pembaruan kata sandi.`,
        url: "/warga/persetujuan-sandi",
        tag: `pwreset-${created.id}`,
      },
      approverRole === "RT" ? user.rt_id : undefined
    )
  );

  return created;
}

export async function listPasswordResetRequests(
  actor: SessionActor,
  statusFilter?: StatusUbahSandi
) {
  if (actor.role !== "RT" && actor.role !== "RW") {
    throw new AppError(403, "Anda tidak memiliki izin melihat daftar ubah kata sandi.", "FORBIDDEN");
  }

  return prisma.permintaanUbahSandi.findMany({
    where: {
      status: statusFilter,
      ...(actor.role === "RT"
        ? {
            approver_role: "RT",
            user: { rt_id: actor.rtId },
          }
        : {}),
    },
    orderBy: [{ status: "asc" }, { created_at: "desc" }],
    select: {
      id: true,
      approver_role: true,
      status: true,
      rejected_reason: true,
      created_at: true,
      resolved_at: true,
      user: {
        select: {
          id: true,
          nama_lengkap: true,
          email: true,
          role: true,
          rt: { select: { id: true, nomor_rt: true } },
        },
      },
      approver: {
        select: {
          id: true,
          nama_lengkap: true,
        },
      },
    },
  });
}

export async function resolvePasswordResetRequest(
  requestId: string,
  decision: "APPROVE" | "REJECT",
  actor: SessionActor,
  rejectedReason?: string
) {
  const request = await prisma.permintaanUbahSandi.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      user_id: true,
      new_password_hash: true,
      approver_role: true,
      status: true,
      user: {
        select: {
          id: true,
          rt_id: true,
          role: true,
        },
      },
    },
  });

  if (!request) {
    throw new AppError(404, "Permintaan ubah kata sandi tidak ditemukan.", "REQUEST_NOT_FOUND");
  }

  if (request.status !== "PENDING") {
    throw new AppError(400, "Permintaan ubah kata sandi ini sudah diproses sebelumnya.", "ALREADY_RESOLVED");
  }

  if (request.approver_role === "RW" && actor.role !== "RW") {
    throw new AppError(
      403,
      "Hanya Ketua RW yang dapat memproses permintaan ubah kata sandi pengurus.",
      "FORBIDDEN"
    );
  }

  if (request.approver_role === "RT" && !canActForRt(actor, request.user.rt_id)) {
    throw new AppError(
      403,
      "Anda tidak memiliki kewenangan atas wilayah RT pemohon.",
      "FORBIDDEN"
    );
  }

  const now = new Date();

  if (decision === "REJECT") {
    if (!rejectedReason || rejectedReason.trim().length < 3) {
      throw new AppError(400, "Alasan penolakan wajib diisi.", "REASON_REQUIRED");
    }

    const rejected = await prisma.permintaanUbahSandi.update({
      where: { id: requestId },
      data: {
        status: "REJECTED",
        approved_by: actor.id,
        rejected_reason: rejectedReason.trim(),
        resolved_at: now,
      },
      select: {
        id: true,
        status: true,
        rejected_reason: true,
        resolved_at: true,
      },
    });

    dispatchPushSafely(() =>
      sendPushToUsers([request.user_id], {
        title: "Permintaan Ubah Sandi Ditolak",
        body: rejectedReason.trim(),
        url: "/ubah-sandi",
        tag: `pwreset-${requestId}`,
      })
    );

    return rejected;
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: request.user_id },
      data: { password_hash: request.new_password_hash },
    });

    return tx.permintaanUbahSandi.update({
      where: { id: requestId },
      data: {
        status: "APPROVED",
        approved_by: actor.id,
        resolved_at: now,
      },
      select: {
        id: true,
        status: true,
        resolved_at: true,
      },
    });
  });

  await revokeAllUserSessions(request.user_id);

  dispatchPushSafely(() =>
    sendPushToUsers([request.user_id], {
      title: "Kata Sandi Berhasil Diperbarui",
      body: "Silakan masuk kembali menggunakan kata sandi baru Anda.",
      url: "/masuk",
      tag: `pwreset-${requestId}`,
    })
  );

  return updated;
}

export async function changeOwnPasswordForRw(
  actor: SessionActor,
  currentPassword: string,
  newPassword: string
) {
  if (actor.role !== "RW") {
    throw new AppError(
      403,
      "Fitur ganti kata sandi langsung hanya tersedia untuk Ketua RW.",
      "FORBIDDEN"
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    select: {
      id: true,
      password_hash: true,
      is_active: true,
    },
  });

  if (!user || !user.is_active || !user.password_hash) {
    throw new AppError(
      404,
      "Akun pengguna tidak ditemukan atau tidak aktif.",
      "USER_NOT_FOUND"
    );
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
  if (!isMatch) {
    throw new AppError(
      400,
      "Kata sandi lama tidak sesuai.",
      "INVALID_CURRENT_PASSWORD"
    );
  }

  if (currentPassword === newPassword) {
    throw new AppError(
      400,
      "Kata sandi baru harus berbeda dari kata sandi lama.",
      "SAME_PASSWORD"
    );
  }

  const newHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await prisma.user.update({
    where: { id: actor.id },
    data: { password_hash: newHash },
  });

  return { updated: true };
}
