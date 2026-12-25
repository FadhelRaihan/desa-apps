import type { HubunganKK, JenisKelamin, KKStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { AppError } from "@/lib/api-response";
import {
  computePiiHash,
  decryptPii,
  encryptPii,
  encryptPiiNullable,
  maskNoKk,
} from "@/lib/pii";
import { prisma } from "@/lib/prisma";
import { canActForRt, type SessionActor } from "@/lib/rbac";
import { recordSecurityAudit } from "@/lib/security-audit";
import {
  dispatchPushSafely,
  sendPushToRoles,
  sendPushToUsers,
} from "@/lib/web-push";

const BCRYPT_ROUNDS = 12;

export interface RegisterMemberInput {
  namaLengkap: string;
  nik: string;
  jenisKelamin: JenisKelamin;
  tanggalLahir: string;
  hubunganKk: HubunganKK;
  noHp?: string;
  createAccount: boolean;
  email?: string;
  password?: string;
}

export interface RegisterKkInput {
  noKk: string;
  rtId: string;
  alamatLengkap: string;
  members: RegisterMemberInput[];
}

export async function listActiveRts() {
  return prisma.rT.findMany({
    select: {
      id: true,
      nomor_rt: true,
    },
    orderBy: { nomor_rt: "asc" },
  });
}

export async function registerKartuKeluarga(input: RegisterKkInput) {
  if (!input.members[0]?.createAccount) {
    throw new AppError(
      400,
      "Anggota pertama sebagai pendaftar utama wajib membuat akun login (Email dan Kata Sandi).",
      "PRIMARY_ACCOUNT_REQUIRED"
    );
  }

  const normalizedNiks = input.members.map((member) => member.nik.trim());
  if (new Set(normalizedNiks).size !== normalizedNiks.length) {
    throw new AppError(
      400,
      "Setiap anggota keluarga harus memiliki NIK yang berbeda.",
      "DUPLICATE_MEMBER_NIK"
    );
  }

  const normalizedEmails = input.members
    .filter((member) => member.createAccount && member.email)
    .map((member) => member.email!.trim().toLowerCase());

  if (new Set(normalizedEmails).size !== normalizedEmails.length) {
    throw new AppError(
      400,
      "Setiap anggota keluarga yang dibuatkan akun harus memakai alamat email yang berbeda.",
      "DUPLICATE_MEMBER_EMAIL"
    );
  }

  const normalizedNoKk = input.noKk.trim();
  const noKkHash = computePiiHash(normalizedNoKk);
  const nikHashes = normalizedNiks.map((nik) => computePiiHash(nik));

  const [rt, existingKk, existingByNik, existingByEmail] = await Promise.all([
    prisma.rT.findUnique({ where: { id: input.rtId }, select: { id: true, nomor_rt: true } }),
    prisma.kartuKeluarga.findFirst({
      where: {
        OR: [{ no_kk_hash: noKkHash }, { no_kk: normalizedNoKk }],
      },
      select: { id: true },
    }),
    prisma.user.findMany({
      where: {
        OR: [
          { nik_hash: { in: nikHashes } },
          { nik: { in: normalizedNiks } },
        ],
      },
      select: { id: true },
    }),
    normalizedEmails.length > 0
      ? prisma.user.findMany({
          where: { email: { in: normalizedEmails } },
          select: { email: true },
        })
      : Promise.resolve([]),
  ]);

  if (!rt) {
    throw new AppError(404, "RT yang dipilih tidak ditemukan.", "RT_NOT_FOUND");
  }

  if (existingKk) {
    throw new AppError(
      409,
      "Nomor Kartu Keluarga tersebut sudah pernah didaftarkan. Silakan cek status pendaftaran.",
      "KK_EXISTS"
    );
  }

  if (existingByNik.length > 0) {
    throw new AppError(
      409,
      "Salah satu NIK anggota keluarga yang dimasukkan sudah terdaftar sebelumnya.",
      "NIK_EXISTS"
    );
  }

  if (existingByEmail.length > 0) {
    throw new AppError(
      409,
      `Email ${existingByEmail[0].email} sudah terdaftar pada akun lain.`,
      "EMAIL_EXISTS"
    );
  }

  const passwordHashes = await Promise.all(
    input.members.map((member) =>
      member.createAccount && member.password
        ? bcrypt.hash(member.password, BCRYPT_ROUNDS)
        : Promise.resolve(null)
    )
  );

  const created = await prisma.$transaction(async (tx) => {
    return tx.kartuKeluarga.create({
      data: {
        no_kk: encryptPii(normalizedNoKk),
        no_kk_hash: noKkHash,
        rt_id: input.rtId,
        alamat_lengkap: input.alamatLengkap.trim(),
        status: "PENDING_RT",
        users: {
          create: input.members.map((member, index) => ({
            rt_id: input.rtId,
            nama_lengkap: member.namaLengkap.trim(),
            nik: encryptPii(normalizedNiks[index]),
            nik_hash: nikHashes[index],
            jenis_kelamin: member.jenisKelamin,
            tanggal_lahir: new Date(member.tanggalLahir),
            email:
              member.createAccount && member.email
                ? member.email.trim().toLowerCase()
                : null,
            password_hash: passwordHashes[index],
            role: "WARGA",
            hubungan_kk: member.hubunganKk,
            no_hp: encryptPiiNullable(member.noHp),
            status_anggota: "PENDING_RT",
            is_active: false,
          })),
        },
      },
      select: {
        id: true,
        no_kk: true,
        status: true,
        created_at: true,
        rt: { select: { nomor_rt: true } },
        _count: { select: { users: true } },
      },
    });
  });

  dispatchPushSafely(() =>
    sendPushToRoles(
      ["RT"],
      {
        title: "Pendaftaran KK Baru",
        body: `Pengajuan KK baru di RT ${String(created.rt.nomor_rt).padStart(2, "0")} menunggu persetujuan.`,
        url: "/warga",
        tag: `kk-new-${created.id}`,
      },
      input.rtId
    )
  );

  return {
    id: created.id,
    noKkMasked: maskNoKk(normalizedNoKk),
    status: created.status,
    rtNomor: created.rt.nomor_rt,
    memberCount: created._count.users,
    createdAt: created.created_at,
  };
}

export async function getKartuKeluargaStatus(query: {
  noKk?: string;
  email?: string;
}) {
  let kk: {
    no_kk: string;
    status: KKStatus;
    rejected_reason: string | null;
    rt_approved_at: Date | null;
    rw_approved_at: Date | null;
    created_at: Date;
    rt: { nomor_rt: number };
    _count: { users: number };
  } | null = null;

  if (query.noKk) {
    const trimmedNoKk = query.noKk.trim();
    const noKkHash = computePiiHash(trimmedNoKk);
    kk = await prisma.kartuKeluarga.findFirst({
      where: {
        OR: [{ no_kk_hash: noKkHash }, { no_kk: trimmedNoKk }],
      },
      select: {
        no_kk: true,
        status: true,
        rejected_reason: true,
        rt_approved_at: true,
        rw_approved_at: true,
        created_at: true,
        rt: { select: { nomor_rt: true } },
        _count: { select: { users: true } },
      },
    });
  } else if (query.email) {
    const user = await prisma.user.findUnique({
      where: { email: query.email.trim().toLowerCase() },
      select: {
        kk: {
          select: {
            no_kk: true,
            status: true,
            rejected_reason: true,
            rt_approved_at: true,
            rw_approved_at: true,
            created_at: true,
            rt: { select: { nomor_rt: true } },
            _count: { select: { users: true } },
          },
        },
      },
    });
    kk = user?.kk ?? null;
  }

  if (!kk) {
    throw new AppError(
      404,
      "Data pendaftaran KK tidak ditemukan. Periksa kembali No. KK atau email Anda.",
      "KK_NOT_FOUND"
    );
  }

  return {
    noKkMasked: maskNoKk(decryptPii(kk.no_kk)),
    rtNomor: kk.rt.nomor_rt,
    status: kk.status,
    rejectedReason: kk.rejected_reason,
    rtApprovedAt: kk.rt_approved_at,
    rwApprovedAt: kk.rw_approved_at,
    createdAt: kk.created_at,
    memberCount: kk._count.users,
  };
}

export async function listKartuKeluargaForApprover(
  actor: SessionActor,
  statusFilter?: KKStatus
) {
  const rows = await prisma.kartuKeluarga.findMany({
    where:
      actor.role === "RT"
        ? {
            rt_id: actor.rtId,
            ...(statusFilter ? { status: statusFilter } : {}),
            OR: [{ status: "PENDING_RT" }, { rt_approved_by: actor.id }],
          }
        : {
            ...(statusFilter ? { status: statusFilter } : {}),
            OR: [
              { status: { in: ["PENDING_RT", "APPROVED_RT"] } },
              { rw_approved_by: actor.id },
              { status: "REJECTED" },
            ],
          },
    orderBy: [{ created_at: "desc" }],
    select: {
      id: true,
      no_kk: true,
      rt_id: true,
      alamat_lengkap: true,
      status: true,
      rejected_reason: true,
      rt_approved_at: true,
      rw_approved_at: true,
      created_at: true,
      rt: { select: { id: true, nomor_rt: true } },
      rt_approver: { select: { id: true, nama_lengkap: true } },
      rw_approver: { select: { id: true, nama_lengkap: true } },
      users: {
        orderBy: { created_at: "asc" },
        select: {
          id: true,
          nama_lengkap: true,
          nik: true,
          jenis_kelamin: true,
          tanggal_lahir: true,
          email: true,
          role: true,
          hubungan_kk: true,
          no_hp: true,
          status_anggota: true,
          is_active: true,
        },
      },
    },
  });

  return rows.map((row) => ({
    ...row,
    no_kk: decryptPii(row.no_kk) ?? row.no_kk,
    users: row.users.map((u) => ({
      ...u,
      nik: decryptPii(u.nik),
      no_hp: decryptPii(u.no_hp),
    })),
  }));
}

export async function approveKartuKeluarga(kkId: string, actor: SessionActor) {
  const kk = await prisma.kartuKeluarga.findUnique({
    where: { id: kkId },
    select: { id: true, rt_id: true, status: true, rt_approved_by: true, rt_approved_at: true },
  });

  if (!kk) {
    throw new AppError(404, "Data KK tidak ditemukan.", "KK_NOT_FOUND");
  }

  if (!canActForRt(actor, kk.rt_id)) {
    throw new AppError(403, "Anda hanya dapat memproses KK di wilayah RT Anda.", "FORBIDDEN");
  }

  if (kk.status === "APPROVED") {
    throw new AppError(400, "Pendaftaran KK ini sudah disetujui sepenuhnya.", "ALREADY_APPROVED");
  }

  if (kk.status === "REJECTED") {
    throw new AppError(400, "Pendaftaran KK yang sudah ditolak tidak dapat disetujui.", "ALREADY_REJECTED");
  }

  const now = new Date();

  if (actor.role === "RT") {
    if (kk.status !== "PENDING_RT") {
      throw new AppError(
        400,
        "KK ini sudah melewati tahap persetujuan RT.",
        "INVALID_STATE"
      );
    }

    const updatedByRt = await prisma.kartuKeluarga.update({
      where: { id: kkId },
      data: {
        status: "APPROVED_RT",
        rt_approved_by: actor.id,
        rt_approved_at: now,
      },
      select: { id: true, status: true, rt_approved_at: true },
    });

    dispatchPushSafely(() =>
      sendPushToRoles(["RW"], {
        title: "KK Menunggu Persetujuan RW",
        body: "Ada pengajuan pendaftaran KK yang sudah disetujui RT.",
        url: "/warga",
        tag: `kk-rt-${kkId}`,
      })
    );

    return updatedByRt;
  }

  if (actor.role !== "RW") {
    throw new AppError(403, "Role Anda tidak berwenang menyetujui pendaftaran KK.", "FORBIDDEN");
  }

  // RW approves APPROVED_RT (or fallback PENDING_RT directly when RT is unavailable)
  const approvedKk = await prisma.$transaction(async (tx) => {
    const updatedKk = await tx.kartuKeluarga.update({
      where: { id: kkId },
      data: {
        status: "APPROVED",
        rt_approved_by: kk.rt_approved_by ?? actor.id,
        rt_approved_at: kk.rt_approved_at ?? now,
        rw_approved_by: actor.id,
        rw_approved_at: now,
      },
      select: { id: true, status: true, rw_approved_at: true },
    });

    await tx.user.updateMany({
      where: { kk_id: kkId },
      data: {
        is_active: true,
        status_anggota: "APPROVED",
        member_approved_by: actor.id,
        member_approved_at: now,
        member_rejected_reason: null,
      },
    });

    return updatedKk;
  });

  recordSecurityAudit({
    actorId: actor.id,
    action: "KK_APPROVED_RW",
    targetType: "KartuKeluarga",
    targetId: kkId,
  });

  dispatchPushSafely(async () => {
    const members = await prisma.user.findMany({
      where: { kk_id: kkId },
      select: { id: true },
    });
    await sendPushToUsers(
      members.map((m) => m.id),
      {
        title: "Pendaftaran KK Disetujui",
        body: "Akun keluarga Anda sudah aktif dan siap digunakan.",
        url: "/beranda",
        tag: `kk-approved-${kkId}`,
      }
    );
  });

  return approvedKk;
}

export async function rejectKartuKeluarga(
  kkId: string,
  reason: string,
  actor: SessionActor
) {
  const kk = await prisma.kartuKeluarga.findUnique({
    where: { id: kkId },
    select: { id: true, rt_id: true, status: true },
  });

  if (!kk) {
    throw new AppError(404, "Data KK tidak ditemukan.", "KK_NOT_FOUND");
  }

  if (!canActForRt(actor, kk.rt_id)) {
    throw new AppError(403, "Anda hanya dapat memproses KK di wilayah RT Anda.", "FORBIDDEN");
  }

  if (kk.status === "APPROVED" || kk.status === "REJECTED") {
    throw new AppError(
      400,
      "KK yang sudah final tidak dapat ditolak melalui alur pendaftaran.",
      "INVALID_STATE"
    );
  }

  const rejectedKk = await prisma.$transaction(async (tx) => {
    const updatedKk = await tx.kartuKeluarga.update({
      where: { id: kkId },
      data: {
        status: "REJECTED",
        rejected_reason: reason.trim(),
      },
      select: { id: true, status: true, rejected_reason: true },
    });

    await tx.user.updateMany({
      where: { kk_id: kkId },
      data: {
        is_active: false,
        status_anggota: "REJECTED",
        member_rejected_reason: reason.trim(),
        member_approved_by: actor.id,
        member_approved_at: new Date(),
      },
    });

    return updatedKk;
  });

  recordSecurityAudit({
    actorId: actor.id,
    action: "KK_REJECTED",
    targetType: "KartuKeluarga",
    targetId: kkId,
    metadata: { reason: reason.trim() },
  });

  dispatchPushSafely(async () => {
    const members = await prisma.user.findMany({
      where: { kk_id: kkId },
      select: { id: true },
    });
    await sendPushToUsers(
      members.map((m) => m.id),
      {
        title: "Pendaftaran KK Ditolak",
        body: reason.trim(),
        url: "/status-pendaftaran",
        tag: `kk-rejected-${kkId}`,
      }
    );
  });

  return rejectedKk;
}
