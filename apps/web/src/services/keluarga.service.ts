import type { HubunganKK, JenisKelamin } from "@prisma/client";
import bcrypt from "bcryptjs";
import { AppError } from "@/lib/api-response";
import {
  computePiiHash,
  decryptPii,
  encryptPii,
  encryptPiiNullable,
} from "@/lib/pii";
import { prisma } from "@/lib/prisma";
import { canActForRt, type SessionActor } from "@/lib/rbac";
import { sendPushToRoles, sendPushToUsers, type PushPayload } from "@/lib/web-push";

function notifyKepalaKeluarga(kkId: string, payload: PushPayload) {
  void prisma.user
    .findMany({
      where: {
        kk_id: kkId,
        hubungan_kk: "KEPALA_KELUARGA",
        is_active: true,
        status_anggota: "APPROVED",
      },
      select: { id: true },
    })
    .then((heads) =>
      sendPushToUsers(
        heads.map((h) => h.id),
        payload
      )
    )
    .catch((err) => {
      console.error("[WebPush] Gagal mengirim notif Kepala Keluarga:", err);
    });
}

const BCRYPT_ROUNDS = 12;

export interface AddFamilyMemberInput {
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

export async function getMyFamily(actor: SessionActor) {
  const [currentUser, kk] = await Promise.all([
    prisma.user.findUnique({
      where: { id: actor.id },
      select: { id: true, hubungan_kk: true },
    }),
    prisma.kartuKeluarga.findUnique({
      where: { id: actor.kkId },
      select: {
        id: true,
        no_kk: true,
        alamat_lengkap: true,
        status: true,
        rt: { select: { id: true, nomor_rt: true } },
        users: {
          orderBy: [{ hubungan_kk: "asc" }, { created_at: "asc" }],
          select: {
            id: true,
            nama_lengkap: true,
            nik: true,
            jenis_kelamin: true,
            tanggal_lahir: true,
            email: true,
            password_hash: true,
            role: true,
            hubungan_kk: true,
            no_hp: true,
            status_anggota: true,
            member_rejected_reason: true,
            is_active: true,
            created_at: true,
          },
        },
      },
    }),
  ]);

  if (!currentUser || !kk) {
    throw new AppError(404, "Data keluarga tidak ditemukan.", "FAMILY_NOT_FOUND");
  }

  const mappedMembers = kk.users.map((member) => ({
    id: member.id,
    nama_lengkap: member.nama_lengkap,
    nik: decryptPii(member.nik),
    jenis_kelamin: member.jenis_kelamin,
    tanggal_lahir: member.tanggal_lahir,
    email: member.email,
    hasAccount: Boolean(member.email && member.password_hash),
    role: member.role,
    hubungan_kk: member.hubungan_kk,
    no_hp: decryptPii(member.no_hp),
    status_anggota: member.status_anggota,
    member_rejected_reason: member.member_rejected_reason,
    is_active: member.is_active,
    created_at: member.created_at,
  }));

  return {
    isKepalaKeluarga: currentUser.hubungan_kk === "KEPALA_KELUARGA",
    kk: {
      id: kk.id,
      no_kk: decryptPii(kk.no_kk) ?? kk.no_kk,
      alamat_lengkap: kk.alamat_lengkap,
      status: kk.status,
      rt: kk.rt,
    },
    members: mappedMembers.filter(
      (member) =>
        member.status_anggota !== "MENINGGAL" &&
        member.status_anggota !== "PINDAH"
    ),
    archivedMembers: mappedMembers.filter(
      (member) =>
        member.status_anggota === "MENINGGAL" ||
        member.status_anggota === "PINDAH"
    ),
  };
}

export async function addFamilyMember(
  actor: SessionActor,
  input: AddFamilyMemberInput
) {
  const currentUser = await prisma.user.findUnique({
    where: { id: actor.id },
    select: {
      id: true,
      nama_lengkap: true,
      hubungan_kk: true,
      kk: { select: { id: true, rt_id: true, status: true } },
    },
  });

  if (!currentUser) {
    throw new AppError(404, "Akun pengguna tidak ditemukan.", "USER_NOT_FOUND");
  }

  if (currentUser.hubungan_kk !== "KEPALA_KELUARGA") {
    throw new AppError(
      403,
      "Hanya Kepala Keluarga yang dapat menambahkan anggota keluarga baru.",
      "FORBIDDEN"
    );
  }

  if (currentUser.kk.status !== "APPROVED") {
    throw new AppError(
      400,
      "KK Anda harus berstatus disetujui sebelum dapat menambah anggota keluarga.",
      "KK_NOT_APPROVED"
    );
  }

  const normalizedNik = input.nik.trim();
  const nikHash = computePiiHash(normalizedNik);
  const normalizedEmail =
    input.createAccount && input.email
      ? input.email.trim().toLowerCase()
      : null;

  const [existingNik, existingEmail] = await Promise.all([
    prisma.user.findFirst({
      where: {
        OR: [{ nik_hash: nikHash }, { nik: normalizedNik }],
      },
      select: { id: true },
    }),
    normalizedEmail
      ? prisma.user.findUnique({
          where: { email: normalizedEmail },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);

  if (existingNik) {
    throw new AppError(
      409,
      "NIK tersebut sudah terdaftar di sistem.",
      "NIK_EXISTS"
    );
  }

  if (existingEmail) {
    throw new AppError(
      409,
      "Alamat email tersebut sudah digunakan oleh akun lain.",
      "EMAIL_EXISTS"
    );
  }

  const isRw = actor.role === "RW";
  const now = new Date();
  const passwordHash =
    input.createAccount && input.password
      ? await bcrypt.hash(input.password, BCRYPT_ROUNDS)
      : null;

  const created = await prisma.user.create({
    data: {
      kk_id: currentUser.kk.id,
      rt_id: currentUser.kk.rt_id,
      nama_lengkap: input.namaLengkap.trim(),
      nik: encryptPii(normalizedNik),
      nik_hash: nikHash,
      jenis_kelamin: input.jenisKelamin,
      tanggal_lahir: new Date(input.tanggalLahir),
      email: normalizedEmail,
      password_hash: passwordHash,
      role: "WARGA",
      hubungan_kk: input.hubunganKk,
      no_hp: encryptPiiNullable(input.noHp),
      status_anggota: isRw ? "APPROVED" : "PENDING_RT",
      is_active: isRw,
      ...(isRw ? { member_approved_by: actor.id, member_approved_at: now } : {}),
    },
    select: {
      id: true,
      nama_lengkap: true,
      nik: true,
      jenis_kelamin: true,
      tanggal_lahir: true,
      email: true,
      hubungan_kk: true,
      status_anggota: true,
    },
  });

  if (!isRw) {
    const pushPayload = {
      title: "Pengajuan Anggota KK Baru",
      body: `${currentUser.nama_lengkap} menambahkan ${created.nama_lengkap} ke daftar keluarga.`,
      url: "/warga",
      tag: `anggota-baru-${created.id}`,
    };
    void (
      actor.role === "RT"
        ? sendPushToRoles(["RW"], pushPayload)
        : sendPushToRoles(["RT"], pushPayload, currentUser.kk.rt_id)
    ).catch((err) => {
      console.error("[WebPush] Gagal mengirim notif anggota baru:", err);
    });
  }

  return {
    ...created,
    nik: decryptPii(created.nik),
  };
}

export async function activateMemberAccount(
  actor: SessionActor,
  memberId: string,
  email: string,
  password: string
) {
  const normalizedEmail = email.trim().toLowerCase();

  const [currentUser, targetMember, existingEmail] = await Promise.all([
    prisma.user.findUnique({
      where: { id: actor.id },
      select: { id: true, hubungan_kk: true, kk_id: true },
    }),
    prisma.user.findUnique({
      where: { id: memberId },
      select: {
        id: true,
        kk_id: true,
        email: true,
        password_hash: true,
        status_anggota: true,
      },
    }),
    prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    }),
  ]);

  if (!currentUser || !targetMember) {
    throw new AppError(404, "Anggota keluarga tidak ditemukan.", "MEMBER_NOT_FOUND");
  }

  if (currentUser.hubungan_kk !== "KEPALA_KELUARGA") {
    throw new AppError(
      403,
      "Hanya Kepala Keluarga yang dapat membuatkan akun login anggota.",
      "FORBIDDEN"
    );
  }

  if (targetMember.kk_id !== currentUser.kk_id) {
    throw new AppError(
      403,
      "Anda hanya dapat mengelola anggota di dalam KK Anda sendiri.",
      "FORBIDDEN"
    );
  }

  if (targetMember.status_anggota !== "APPROVED") {
    throw new AppError(
      400,
      "Anggota keluarga harus disetujui Ketua RT terlebih dahulu sebelum dibuatkan akun login.",
      "MEMBER_NOT_APPROVED"
    );
  }

  if (targetMember.email || targetMember.password_hash) {
    throw new AppError(
      409,
      "Anggota keluarga ini sudah memiliki akun login.",
      "ACCOUNT_EXISTS"
    );
  }

  if (existingEmail) {
    throw new AppError(
      409,
      "Alamat email tersebut sudah digunakan oleh akun lain.",
      "EMAIL_EXISTS"
    );
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  return prisma.user.update({
    where: { id: memberId },
    data: {
      email: normalizedEmail,
      password_hash: passwordHash,
      is_active: true,
    },
    select: {
      id: true,
      nama_lengkap: true,
      email: true,
      is_active: true,
    },
  });
}

export async function listPendingMembersForApprover(actor: SessionActor) {
  if (actor.role !== "RT" && actor.role !== "RW") {
    throw new AppError(403, "Anda tidak memiliki izin melihat antrean anggota baru.", "FORBIDDEN");
  }

  const rows = await prisma.user.findMany({
    where: {
      kk: { status: "APPROVED" },
      ...(actor.role === "RT"
        ? { rt_id: actor.rtId, kk_id: { not: actor.kkId } }
        : {}),
      OR: [
        { status_anggota: "PENDING_RT" },
        { member_approved_by: actor.id },
      ],
    },
    orderBy: [
      { status_anggota: "asc" },
      { member_approved_at: "desc" },
      { created_at: "desc" },
    ],
    select: {
      id: true,
      nama_lengkap: true,
      nik: true,
      jenis_kelamin: true,
      tanggal_lahir: true,
      email: true,
      hubungan_kk: true,
      no_hp: true,
      status_anggota: true,
      member_rejected_reason: true,
      created_at: true,
      rt: { select: { id: true, nomor_rt: true } },
      kk: { select: { id: true, no_kk: true, alamat_lengkap: true } },
    },
  });

  return rows.map((row) => ({
    ...row,
    nik: decryptPii(row.nik),
    no_hp: decryptPii(row.no_hp),
    kk: {
      ...row.kk,
      no_kk: decryptPii(row.kk.no_kk) ?? row.kk.no_kk,
    },
  }));
}

export async function approvePendingMember(
  memberId: string,
  actor: SessionActor
) {
  const member = await prisma.user.findUnique({
    where: { id: memberId },
    select: {
      id: true,
      nama_lengkap: true,
      kk_id: true,
      rt_id: true,
      status_anggota: true,
      kk: { select: { status: true } },
    },
  });

  if (!member) {
    throw new AppError(404, "Data anggota keluarga tidak ditemukan.", "MEMBER_NOT_FOUND");
  }

  if (actor.role === "RT" && member.kk_id === actor.kkId) {
    throw new AppError(
      403,
      "Pengajuan anggota dari KK Ketua RT hanya dapat diproses oleh Ketua RW.",
      "SELF_APPROVAL_FORBIDDEN"
    );
  }

  if (!canActForRt(actor, member.rt_id)) {
    throw new AppError(
      403,
      "Anda hanya dapat memproses anggota keluarga di wilayah RT Anda.",
      "FORBIDDEN"
    );
  }

  if (member.kk.status !== "APPROVED") {
    throw new AppError(
      400,
      "KK anggota ini belum disetujui penuh.",
      "KK_NOT_APPROVED"
    );
  }

  if (member.status_anggota !== "PENDING_RT") {
    throw new AppError(
      400,
      "Pengajuan anggota ini sudah diproses sebelumnya.",
      "INVALID_STATE"
    );
  }

  const updated = await prisma.user.update({
    where: { id: memberId },
    data: {
      status_anggota: "APPROVED",
      is_active: true,
      member_approved_by: actor.id,
      member_approved_at: new Date(),
      member_rejected_reason: null,
    },
    select: {
      id: true,
      status_anggota: true,
      is_active: true,
      member_approved_at: true,
    },
  });

  notifyKepalaKeluarga(member.kk_id, {
    title: "Anggota Keluarga Disetujui",
    body: `${member.nama_lengkap} telah disetujui dan terdaftar di KK Anda.`,
    url: "/profil/keluarga",
    tag: `anggota-approved-${member.id}`,
  });

  return updated;
}

export async function rejectPendingMember(
  memberId: string,
  reason: string,
  actor: SessionActor
) {
  const member = await prisma.user.findUnique({
    where: { id: memberId },
    select: {
      id: true,
      nama_lengkap: true,
      kk_id: true,
      rt_id: true,
      status_anggota: true,
      kk: { select: { status: true } },
    },
  });

  if (!member) {
    throw new AppError(404, "Data anggota keluarga tidak ditemukan.", "MEMBER_NOT_FOUND");
  }

  if (actor.role === "RT" && member.kk_id === actor.kkId) {
    throw new AppError(
      403,
      "Pengajuan anggota dari KK Ketua RT hanya dapat diproses oleh Ketua RW.",
      "SELF_APPROVAL_FORBIDDEN"
    );
  }

  if (!canActForRt(actor, member.rt_id)) {
    throw new AppError(
      403,
      "Anda hanya dapat memproses anggota keluarga di wilayah RT Anda.",
      "FORBIDDEN"
    );
  }

  if (member.status_anggota !== "PENDING_RT") {
    throw new AppError(
      400,
      "Pengajuan anggota ini sudah diproses sebelumnya.",
      "INVALID_STATE"
    );
  }

  const updated = await prisma.user.update({
    where: { id: memberId },
    data: {
      status_anggota: "REJECTED",
      is_active: false,
      member_rejected_reason: reason.trim(),
      member_approved_by: actor.id,
      member_approved_at: new Date(),
    },
    select: {
      id: true,
      status_anggota: true,
      member_rejected_reason: true,
    },
  });

  notifyKepalaKeluarga(member.kk_id, {
    title: "Pengajuan Anggota KK Ditolak",
    body: `${member.nama_lengkap} ditolak: ${reason.trim()}`,
    url: "/profil/keluarga",
    tag: `anggota-rejected-${member.id}`,
  });

  return updated;
}
