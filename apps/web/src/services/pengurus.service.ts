import type { Role } from "@prisma/client";
import { AppError } from "@/lib/api-response";
import { decryptPii } from "@/lib/pii";
import { prisma } from "@/lib/prisma";
import type { SessionActor } from "@/lib/rbac";
import { revokeAllUserSessions } from "@/lib/redis";
import { recordSecurityAudit } from "@/lib/security-audit";
import { sendPushToUsers } from "@/lib/web-push";

const ROLE_DISPLAY_LABEL: Record<AssignablePengurusRole, string> = {
  WARGA: "Warga Biasa",
  RT: "Ketua RT",
  SEKRETARIS: "Sekretaris RW",
  BENDAHARA: "Bendahara RW",
};

export type AssignablePengurusRole = Exclude<Role, "RW">;

export interface UpdateUserRoleOptions {
  replaceExistingRt?: boolean;
}

export function formatRtLabel(nomorRt: number): string {
  return `RT ${String(nomorRt).padStart(2, "0")}`;
}

export function formatPengurusRoleLabel(
  role: AssignablePengurusRole,
  nomorRt?: number
): string {
  if (role === "RT" && nomorRt !== undefined) {
    return `Ketua ${formatRtLabel(nomorRt)}`;
  }
  return ROLE_DISPLAY_LABEL[role];
}

export async function listRtsForPengurus() {
  return prisma.rT.findMany({
    orderBy: { nomor_rt: "asc" },
    select: { id: true, nomor_rt: true },
  });
}

export async function listWargaForPengurus(search?: string) {
  const trimmed = search?.trim();

  const rows = await prisma.user.findMany({
    where: {
      is_active: true,
      status_anggota: "APPROVED",
      email: { not: null },
      password_hash: { not: null },
      kk: { status: "APPROVED" },
      ...(trimmed
        ? {
            OR: [
              { nama_lengkap: { contains: trimmed, mode: "insensitive" } },
              { email: { contains: trimmed, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ role: "asc" }, { nama_lengkap: "asc" }],
    select: {
      id: true,
      nama_lengkap: true,
      email: true,
      role: true,
      hubungan_kk: true,
      no_hp: true,
      rt: { select: { id: true, nomor_rt: true } },
      kk: { select: { id: true, no_kk: true, alamat_lengkap: true } },
    },
  });

  return rows.map((row) => ({
    ...row,
    no_hp: decryptPii(row.no_hp),
    kk: {
      ...row.kk,
      no_kk: decryptPii(row.kk.no_kk) ?? row.kk.no_kk,
    },
  }));
}

export async function updateUserRole(
  targetUserId: string,
  newRole: AssignablePengurusRole,
  actor: SessionActor,
  options?: UpdateUserRoleOptions
) {
  if (actor.role !== "RW") {
    throw new AppError(
      403,
      "Hanya Ketua RW yang dapat mengelola jabatan pengurus.",
      "FORBIDDEN"
    );
  }

  if (targetUserId === actor.id) {
    throw new AppError(
      400,
      "Anda tidak dapat mengubah jabatan akun Ketua RW sendiri.",
      "SELF_UPDATE"
    );
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: {
      id: true,
      nama_lengkap: true,
      email: true,
      password_hash: true,
      role: true,
      rt_id: true,
      rt: { select: { id: true, nomor_rt: true } },
      status_anggota: true,
      is_active: true,
      kk: { select: { status: true } },
    },
  });

  if (!target) {
    throw new AppError(404, "Akun warga tidak ditemukan.", "USER_NOT_FOUND");
  }

  if (
    !target.email ||
    !target.password_hash ||
    !target.is_active ||
    target.status_anggota !== "APPROVED" ||
    target.kk.status !== "APPROVED"
  ) {
    throw new AppError(
      400,
      "Hanya anggota keluarga aktif yang memiliki akun login yang dapat ditetapkan sebagai pengurus.",
      "USER_NOT_ACTIVE"
    );
  }

  if (target.role === "RW") {
    throw new AppError(
      400,
      "Jabatan Ketua RW dikelola langsung oleh Admin sistem.",
      "PROTECTED_ROLE"
    );
  }

  const rtLabel = formatRtLabel(target.rt.nomor_rt);

  const { updated, replacedLeaders } = await prisma.$transaction(async (tx) => {
    let demotedLeaders: Array<{ id: string; nama_lengkap: string }> = [];

    if (newRole === "RT") {
      // Lock the RT row so concurrent assignments cannot create duplicate Ketua RT
      await tx.$executeRaw`SELECT id FROM "RT" WHERE id = ${target.rt_id} FOR UPDATE`;

      const existingRtLeaders = await tx.user.findMany({
        where: {
          rt_id: target.rt_id,
          role: "RT",
          is_active: true,
          status_anggota: "APPROVED",
          id: { not: targetUserId },
        },
        select: { id: true, nama_lengkap: true },
      });

      if (existingRtLeaders.length > 0 && !options?.replaceExistingRt) {
        const leaderNames = existingRtLeaders
          .map((leader) => leader.nama_lengkap)
          .join(", ");
        throw new AppError(
          409,
          `${rtLabel} sudah memiliki Ketua RT aktif (${leaderNames}). Turunkan jabatan Ketua RT saat ini terlebih dahulu atau aktifkan opsi ganti Ketua RT.`,
          "RT_ALREADY_HAS_LEADER"
        );
      }

      if (existingRtLeaders.length > 0 && options?.replaceExistingRt) {
        demotedLeaders = existingRtLeaders;
        await tx.user.updateMany({
          where: { id: { in: existingRtLeaders.map((leader) => leader.id) } },
          data: { role: "WARGA" },
        });
      }
    }

    const updatedUser = await tx.user.update({
      where: { id: targetUserId },
      data: { role: newRole },
      select: {
        id: true,
        nama_lengkap: true,
        email: true,
        role: true,
        rt: { select: { id: true, nomor_rt: true } },
      },
    });

    return { updated: updatedUser, replacedLeaders: demotedLeaders };
  });

  // Revoke active sessions so the updated role permissions take effect immediately
  await Promise.all([
    revokeAllUserSessions(targetUserId),
    ...replacedLeaders.map((leader) => revokeAllUserSessions(leader.id)),
  ]);

  recordSecurityAudit({
    actorId: actor.id,
    action: "ROLE_UPDATED",
    targetType: "User",
    targetId: targetUserId,
    metadata: {
      previousRole: target.role,
      newRole,
      rtNomor: target.rt.nomor_rt,
      replacedUserIds: replacedLeaders.map((leader) => leader.id),
    },
  });

  for (const leader of replacedLeaders) {
    recordSecurityAudit({
      actorId: actor.id,
      action: "ROLE_UPDATED",
      targetType: "User",
      targetId: leader.id,
      metadata: {
        previousRole: "RT",
        newRole: "WARGA",
        rtNomor: target.rt.nomor_rt,
        replacedByUserId: targetUserId,
      },
    });
  }

  const nextRoleLabel = formatPengurusRoleLabel(newRole, target.rt.nomor_rt);
  void sendPushToUsers([targetUserId], {
    title: "Jabatan Pengurus Diperbarui",
    body: `Peran Anda di Desa Apps kini ditetapkan sebagai ${nextRoleLabel}.`,
    url: "/profil",
    tag: `jabatan-pengurus-${targetUserId}`,
  }).catch((err) => {
    console.error("[WebPush] Gagal mengirim notif jabatan pengurus:", err);
  });

  if (replacedLeaders.length > 0) {
    void sendPushToUsers(
      replacedLeaders.map((leader) => leader.id),
      {
        title: "Jabatan Pengurus Diperbarui",
        body: `Jabatan Ketua ${rtLabel} telah dialihkan kepada ${target.nama_lengkap}. Peran Anda kini kembali menjadi Warga Biasa.`,
        url: "/profil",
        tag: `jabatan-diganti-${target.rt_id}`,
      }
    ).catch((err) => {
      console.error("[WebPush] Gagal mengirim notif pergantian Ketua RT:", err);
    });
  }

  return { ...updated, replacedLeaders };
}
