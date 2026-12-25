import { AppError } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import type { SessionActor } from "@/lib/rbac";
import { recordSecurityAudit } from "@/lib/security-audit";

export interface RtWithStatsDto {
  id: string;
  nomor_rt: number;
  created_at: string;
  kk_count: number;
  user_count: number;
  sirene_device_count: number;
  ketua_rt_name: string | null;
  can_delete: boolean;
}

export async function listRtsWithStats(): Promise<RtWithStatsDto[]> {
  const rows = await prisma.rT.findMany({
    orderBy: { nomor_rt: "asc" },
    select: {
      id: true,
      nomor_rt: true,
      created_at: true,
      users: {
        where: {
          role: "RT",
          is_active: true,
          status_anggota: "APPROVED",
        },
        take: 1,
        select: { nama_lengkap: true },
      },
      _count: {
        select: {
          kartu_keluarga: true,
          users: true,
          sirene_devices: true,
          sirene_logs: true,
          pengaduan: true,
          perubahan_data: true,
        },
      },
    },
  });

  return rows.map((row) => {
    const totalRefs =
      row._count.kartu_keluarga +
      row._count.users +
      row._count.sirene_devices +
      row._count.sirene_logs +
      row._count.pengaduan +
      row._count.perubahan_data;

    return {
      id: row.id,
      nomor_rt: row.nomor_rt,
      created_at: row.created_at.toISOString(),
      kk_count: row._count.kartu_keluarga,
      user_count: row._count.users,
      sirene_device_count: row._count.sirene_devices,
      ketua_rt_name: row.users[0]?.nama_lengkap ?? null,
      can_delete: totalRefs === 0,
    };
  });
}

export async function createRt(
  nomorRt: number,
  actor: SessionActor
): Promise<RtWithStatsDto> {
  if (actor.role !== "RW") {
    throw new AppError(
      403,
      "Hanya Ketua RW yang dapat menambahkan wilayah RT baru.",
      "FORBIDDEN"
    );
  }

  const existing = await prisma.rT.findUnique({
    where: { nomor_rt: nomorRt },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(
      409,
      `RT ${String(nomorRt).padStart(2, "0")} sudah terdaftar.`,
      "RT_EXISTS"
    );
  }

  const created = await prisma.rT.create({
    data: { nomor_rt: nomorRt },
    select: { id: true, nomor_rt: true, created_at: true },
  });

  recordSecurityAudit({
    actorId: actor.id,
    action: "RT_CREATED",
    targetType: "RT",
    targetId: created.id,
    metadata: { nomorRt: created.nomor_rt },
  });

  return {
    id: created.id,
    nomor_rt: created.nomor_rt,
    created_at: created.created_at.toISOString(),
    kk_count: 0,
    user_count: 0,
    sirene_device_count: 0,
    ketua_rt_name: null,
    can_delete: true,
  };
}

export async function deleteRt(
  rtId: string,
  actor: SessionActor
): Promise<{ deleted: true }> {
  if (actor.role !== "RW") {
    throw new AppError(
      403,
      "Hanya Ketua RW yang dapat menghapus wilayah RT.",
      "FORBIDDEN"
    );
  }

  const existing = await prisma.rT.findUnique({
    where: { id: rtId },
    select: {
      id: true,
      nomor_rt: true,
      _count: {
        select: {
          kartu_keluarga: true,
          users: true,
          sirene_devices: true,
          sirene_logs: true,
          pengaduan: true,
          perubahan_data: true,
        },
      },
    },
  });

  if (!existing) {
    throw new AppError(404, "Wilayah RT tidak ditemukan.", "NOT_FOUND");
  }

  const totalRefs =
    existing._count.kartu_keluarga +
    existing._count.users +
    existing._count.sirene_devices +
    existing._count.sirene_logs +
    existing._count.pengaduan +
    existing._count.perubahan_data;

  if (totalRefs > 0) {
    throw new AppError(
      400,
      `RT ${String(existing.nomor_rt).padStart(2, "0")} tidak dapat dihapus karena masih memiliki data warga, pengaduan, atau perangkat sirine.`,
      "RT_IN_USE"
    );
  }

  await prisma.rT.delete({ where: { id: existing.id } });

  recordSecurityAudit({
    actorId: actor.id,
    action: "RT_DELETED",
    targetType: "RT",
    targetId: existing.id,
    metadata: { nomorRt: existing.nomor_rt },
  });

  return { deleted: true };
}
