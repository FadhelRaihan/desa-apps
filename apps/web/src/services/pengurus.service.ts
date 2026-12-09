import type { Role } from "@prisma/client";
import { AppError } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import type { SessionActor } from "@/lib/rbac";
import { revokeAllUserSessions } from "@/lib/redis";

export type AssignablePengurusRole = Exclude<Role, "RW">;

export async function listWargaForPengurus(search?: string) {
  const trimmed = search?.trim();

  return prisma.user.findMany({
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
}

export async function updateUserRole(
  targetUserId: string,
  newRole: AssignablePengurusRole,
  actor: SessionActor
) {
  if (actor.role !== "RW") {
    throw new AppError(403, "Hanya Ketua RW yang dapat mengelola jabatan pengurus.", "FORBIDDEN");
  }

  if (targetUserId === actor.id) {
    throw new AppError(400, "Anda tidak dapat mengubah jabatan akun Ketua RW sendiri.", "SELF_UPDATE");
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: {
      id: true,
      nama_lengkap: true,
      email: true,
      password_hash: true,
      role: true,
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

  const updated = await prisma.user.update({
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

  // Revoke active sessions so the updated role permissions take effect immediately
  await revokeAllUserSessions(targetUserId);

  return updated;
}
