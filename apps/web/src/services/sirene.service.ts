import crypto from "node:crypto";
import type { Prisma, SireneStatus } from "@prisma/client";
import { AppError } from "@/lib/api-response";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import type { SessionActor } from "@/lib/rbac";
import {
  checkRateLimit,
  consumeTuyaOAuthState,
  deleteTuyaPendingSession,
  getTuyaPendingSession,
  publishSireneEvent,
  storeTuyaOAuthState,
  storeTuyaPendingSession,
} from "@/lib/redis";
import {
  buildTuyaAuthorizeUrl,
  exchangeTuyaOAuthCode,
  isTuyaConfigured,
  listTuyaUserDevices,
  refreshTuyaAccessToken,
  sendTuyaSwitchCommand,
  type TuyaDeviceSummary,
} from "@/lib/tuya";
import type { RegisterSireneDeviceInput } from "@/lib/validators/sirene";
import { sendPushToRt } from "@/lib/web-push";

const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;

interface PendingTuyaSession {
  userId: string;
  encryptedAccessToken: string;
  encryptedRefreshToken: string;
  expiresAt: string;
  devices: TuyaDeviceSummary[];
}

export interface SireneDeviceDto {
  id: string;
  device_name: string;
  tuya_device_id: string;
  is_online: boolean;
  last_seen_at: string | null;
  created_at: string;
  rt_nomor: number;
  owner_name: string;
}

export interface ActiveSireneDto {
  id: string;
  rt_id: string;
  rt_nomor: number;
  triggered_by_name: string;
  triggered_at: string;
}

export interface SireneLogDto {
  id: string;
  rt_id: string;
  rt_nomor: number;
  status: SireneStatus;
  triggered_at: string;
  triggered_by: {
    id: string;
    nama_lengkap: string;
  };
  deactivated_at: string | null;
  deactivated_by: {
    id: string;
    nama_lengkap: string;
  } | null;
}

export interface HardwareDispatchSummary {
  totalDevices: number;
  succeededDevices: number;
  failedDevices: number;
  tuyaConfigured: boolean;
}

const SIRENE_LOG_SELECT = {
  id: true,
  rt_id: true,
  status: true,
  triggered_at: true,
  deactivated_at: true,
  rt: {
    select: {
      nomor_rt: true,
    },
  },
  triggered_by: {
    select: {
      id: true,
      nama_lengkap: true,
    },
  },
  deactivated_by: {
    select: {
      id: true,
      nama_lengkap: true,
    },
  },
} satisfies Prisma.SireneLogSelect;

type SireneLogRow = Prisma.SireneLogGetPayload<{
  select: typeof SIRENE_LOG_SELECT;
}>;

function serializeLog(row: SireneLogRow): SireneLogDto {
  return {
    id: row.id,
    rt_id: row.rt_id,
    rt_nomor: row.rt.nomor_rt,
    status: row.status,
    triggered_at: row.triggered_at.toISOString(),
    triggered_by: row.triggered_by,
    deactivated_at: row.deactivated_at?.toISOString() ?? null,
    deactivated_by: row.deactivated_by,
  };
}

export async function listMySireneDevices(
  actor: SessionActor
): Promise<SireneDeviceDto[]> {
  const devices = await prisma.sireneDevice.findMany({
    where:
      actor.role === "RW"
        ? undefined
        : {
            OR: [{ user_id: actor.id }, { kk_id: actor.kkId }],
          },
    orderBy: { created_at: "desc" },
    select: {
      id: true,
      device_name: true,
      tuya_device_id: true,
      is_online: true,
      last_seen_at: true,
      created_at: true,
      rt: { select: { nomor_rt: true } },
      user: { select: { nama_lengkap: true } },
    },
  });

  return devices.map((device) => ({
    id: device.id,
    device_name: device.device_name,
    tuya_device_id: device.tuya_device_id,
    is_online: device.is_online,
    last_seen_at: device.last_seen_at?.toISOString() ?? null,
    created_at: device.created_at.toISOString(),
    rt_nomor: device.rt.nomor_rt,
    owner_name: device.user.nama_lengkap,
  }));
}

export async function createTuyaAuthorizeRedirect(
  actor: SessionActor
): Promise<string> {
  const state = crypto.randomBytes(24).toString("hex");
  const authorizeUrl = buildTuyaAuthorizeUrl(state);
  await storeTuyaOAuthState(state, actor.id);
  return authorizeUrl;
}

export async function handleTuyaOAuthCallback(
  code: string,
  state: string
): Promise<{ pendingToken: string }> {
  const userId = await consumeTuyaOAuthState(state);
  if (!userId) {
    throw new AppError(
      400,
      "Sesi otorisasi Tuya tidak valid atau sudah kedaluwarsa. Silakan ulangi.",
      "INVALID_OAUTH_STATE"
    );
  }

  const tokenData = await exchangeTuyaOAuthCode(code);
  const devices = await listTuyaUserDevices(tokenData.accessToken, tokenData.uid);

  const pendingSession: PendingTuyaSession = {
    userId,
    encryptedAccessToken: encryptSecret(tokenData.accessToken),
    encryptedRefreshToken: encryptSecret(tokenData.refreshToken),
    expiresAt: tokenData.expiresAt.toISOString(),
    devices,
  };

  const pendingToken = crypto.randomBytes(24).toString("hex");
  await storeTuyaPendingSession(pendingToken, JSON.stringify(pendingSession));

  return { pendingToken };
}

export async function getPendingTuyaDevices(
  actor: SessionActor,
  pendingToken: string
): Promise<TuyaDeviceSummary[]> {
  const raw = await getTuyaPendingSession(pendingToken);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw) as PendingTuyaSession;
    if (parsed.userId !== actor.id) {
      return [];
    }
    return parsed.devices;
  } catch {
    return [];
  }
}

export async function registerSireneDevice(
  actor: SessionActor,
  input: RegisterSireneDeviceInput
): Promise<SireneDeviceDto> {
  const rawPending = await getTuyaPendingSession(input.pendingToken);
  if (!rawPending) {
    throw new AppError(
      400,
      "Sesi pemilihan perangkat Tuya telah kedaluwarsa. Silakan hubungkan ulang akun Tuya.",
      "PENDING_SESSION_EXPIRED"
    );
  }

  const pending = JSON.parse(rawPending) as PendingTuyaSession;
  if (pending.userId !== actor.id) {
    throw new AppError(
      403,
      "Anda tidak berhak menggunakan sesi perangkat Tuya ini.",
      "FORBIDDEN"
    );
  }

  const matchedDevice = pending.devices.find((d) => d.id === input.deviceId);
  if (!matchedDevice) {
    throw new AppError(
      400,
      "Perangkat Smart Breaker yang dipilih tidak ditemukan pada akun Tuya Anda.",
      "DEVICE_NOT_IN_ACCOUNT"
    );
  }

  const existing = await prisma.sireneDevice.findUnique({
    where: { tuya_device_id: input.deviceId },
    select: { id: true, user_id: true },
  });

  if (existing && existing.user_id !== actor.id) {
    throw new AppError(
      409,
      "Perangkat Smart Breaker ini sudah terdaftar pada akun warga lain.",
      "DEVICE_ALREADY_REGISTERED"
    );
  }

  const now = new Date();
  const saved = existing
    ? await prisma.sireneDevice.update({
        where: { id: existing.id },
        data: {
          device_name: input.deviceName,
          tuya_access_token: pending.encryptedAccessToken,
          tuya_refresh_token: pending.encryptedRefreshToken,
          tuya_token_expires_at: new Date(pending.expiresAt),
          is_online: matchedDevice.online,
          last_seen_at: now,
        },
        select: {
          id: true,
          device_name: true,
          tuya_device_id: true,
          is_online: true,
          last_seen_at: true,
          created_at: true,
          rt: { select: { nomor_rt: true } },
          user: { select: { nama_lengkap: true } },
        },
      })
    : await prisma.sireneDevice.create({
        data: {
          user_id: actor.id,
          kk_id: actor.kkId,
          rt_id: actor.rtId,
          device_name: input.deviceName,
          tuya_device_id: input.deviceId,
          tuya_access_token: pending.encryptedAccessToken,
          tuya_refresh_token: pending.encryptedRefreshToken,
          tuya_token_expires_at: new Date(pending.expiresAt),
          is_online: matchedDevice.online,
          last_seen_at: now,
        },
        select: {
          id: true,
          device_name: true,
          tuya_device_id: true,
          is_online: true,
          last_seen_at: true,
          created_at: true,
          rt: { select: { nomor_rt: true } },
          user: { select: { nama_lengkap: true } },
        },
      });

  await deleteTuyaPendingSession(input.pendingToken);

  return {
    id: saved.id,
    device_name: saved.device_name,
    tuya_device_id: saved.tuya_device_id,
    is_online: saved.is_online,
    last_seen_at: saved.last_seen_at?.toISOString() ?? null,
    created_at: saved.created_at.toISOString(),
    rt_nomor: saved.rt.nomor_rt,
    owner_name: saved.user.nama_lengkap,
  };
}

export async function deleteSireneDevice(
  deviceId: string,
  actor: SessionActor
): Promise<{ deleted: true }> {
  const existing = await prisma.sireneDevice.findUnique({
    where: { id: deviceId },
    select: { id: true, user_id: true, kk_id: true },
  });

  if (!existing) {
    throw new AppError(404, "Perangkat sirine tidak ditemukan.", "NOT_FOUND");
  }

  const canDelete =
    actor.role === "RW" ||
    existing.user_id === actor.id ||
    existing.kk_id === actor.kkId;

  if (!canDelete) {
    throw new AppError(
      403,
      "Anda tidak memiliki izin menghapus perangkat sirine ini.",
      "FORBIDDEN"
    );
  }

  await prisma.sireneDevice.delete({ where: { id: existing.id } });
  return { deleted: true };
}

async function dispatchSwitchToRtDevices(
  rtId: string,
  turnOn: boolean
): Promise<HardwareDispatchSummary> {
  const tuyaReady = isTuyaConfigured();
  const devices = await prisma.sireneDevice.findMany({
    where: { rt_id: rtId },
    select: {
      id: true,
      tuya_device_id: true,
      tuya_access_token: true,
      tuya_refresh_token: true,
      tuya_token_expires_at: true,
    },
  });

  if (devices.length === 0 || !tuyaReady) {
    return {
      totalDevices: devices.length,
      succeededDevices: 0,
      failedDevices: 0,
      tuyaConfigured: tuyaReady,
    };
  }

  const results = await Promise.allSettled(
    devices.map(async (device) => {
      let accessToken = decryptSecret(device.tuya_access_token);
      const refreshToken = decryptSecret(device.tuya_refresh_token);

      if (
        device.tuya_token_expires_at.getTime() <=
        Date.now() + TOKEN_REFRESH_BUFFER_MS
      ) {
        const refreshed = await refreshTuyaAccessToken(refreshToken);
        accessToken = refreshed.accessToken;
        await prisma.sireneDevice.update({
          where: { id: device.id },
          data: {
            tuya_access_token: encryptSecret(refreshed.accessToken),
            tuya_refresh_token: encryptSecret(refreshed.refreshToken),
            tuya_token_expires_at: refreshed.expiresAt,
          },
        });
      }

      await sendTuyaSwitchCommand(accessToken, device.tuya_device_id, turnOn);
      await prisma.sireneDevice.update({
        where: { id: device.id },
        data: { is_online: true, last_seen_at: new Date() },
      });
    })
  );

  let succeededDevices = 0;
  let failedDevices = 0;
  results.forEach((res, idx) => {
    if (res.status === "fulfilled") {
      succeededDevices += 1;
    } else {
      failedDevices += 1;
      console.error(
        `[Tuya] Gagal kontrol perangkat ${devices[idx]?.tuya_device_id}:`,
        res.reason
      );
    }
  });

  return {
    totalDevices: devices.length,
    succeededDevices,
    failedDevices,
    tuyaConfigured: tuyaReady,
  };
}

export async function getActiveSireneForRt(
  rtId: string
): Promise<ActiveSireneDto | null> {
  const active = await prisma.sireneLog.findFirst({
    where: {
      rt_id: rtId,
      status: "ACTIVE",
    },
    orderBy: { triggered_at: "desc" },
    select: {
      id: true,
      rt_id: true,
      triggered_at: true,
      rt: { select: { nomor_rt: true } },
      triggered_by: { select: { nama_lengkap: true } },
    },
  });

  if (!active) {
    return null;
  }

  return {
    id: active.id,
    rt_id: active.rt_id,
    rt_nomor: active.rt.nomor_rt,
    triggered_by_name: active.triggered_by.nama_lengkap,
    triggered_at: active.triggered_at.toISOString(),
  };
}

export async function triggerSirene(actor: SessionActor): Promise<{
  log: SireneLogDto;
  hardware: HardwareDispatchSummary;
}> {
  const allowed = await checkRateLimit(
    `ratelimit:sirene:trigger:${actor.rtId}`,
    5,
    60
  );
  if (!allowed) {
    throw new AppError(
      429,
      "Terlalu banyak permintaan sirine dalam 1 menit. Tunggu sebentar.",
      "RATE_LIMITED"
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    select: {
      id: true,
      nama_lengkap: true,
      rt_id: true,
      rt: { select: { nomor_rt: true } },
    },
  });

  if (!user) {
    throw new AppError(404, "Akun pengguna tidak ditemukan.", "USER_NOT_FOUND");
  }

  const existingActive = await prisma.sireneLog.findFirst({
    where: { rt_id: user.rt_id, status: "ACTIVE" },
    orderBy: { triggered_at: "desc" },
    select: SIRENE_LOG_SELECT,
  });

  const activeLog =
    existingActive ??
    (await prisma.sireneLog.create({
      data: {
        rt_id: user.rt_id,
        triggered_by_user_id: user.id,
        status: "ACTIVE",
      },
      select: SIRENE_LOG_SELECT,
    }));

  const hardware = await dispatchSwitchToRtDevices(user.rt_id, true);
  const rtLabel = String(user.rt.nomor_rt).padStart(2, "0");

  try {
    await publishSireneEvent({
      action: "ACTIVATE",
      rtId: user.rt_id,
      triggeredByName: activeLog.triggered_by.nama_lengkap,
      timestamp: activeLog.triggered_at.toISOString(),
    });
  } catch (error) {
    console.error("[Sirene] Gagal publish event ACTIVATE ke Redis:", error);
  }

  if (!existingActive) {
    void sendPushToRt(user.rt_id, {
      title: `DARURAT! Sirine RT ${rtLabel} Aktif`,
      body: `Diaktifkan oleh ${user.nama_lengkap}. Segera periksa kondisi lingkungan sekitar!`,
      url: "/beranda",
      tag: `sirene-rt-${user.rt_id}`,
      requireInteraction: true,
    }).catch((err) => {
      console.error("[WebPush] Gagal mengirim notif darurat sirine:", err);
    });
  }

  return {
    log: serializeLog(activeLog),
    hardware,
  };
}

export async function deactivateSirene(
  actor: SessionActor,
  requestedRtId?: string
): Promise<{
  deactivatedCount: number;
  hardware: HardwareDispatchSummary;
}> {
  const targetRtId =
    requestedRtId && actor.role === "RW" ? requestedRtId : actor.rtId;

  if (requestedRtId && requestedRtId !== actor.rtId && actor.role !== "RW") {
    throw new AppError(
      403,
      "Anda hanya dapat mematikan sirine di wilayah RT Anda sendiri.",
      "FORBIDDEN"
    );
  }

  const [actorRow, rtRow] = await Promise.all([
    prisma.user.findUnique({
      where: { id: actor.id },
      select: { nama_lengkap: true },
    }),
    prisma.rT.findUnique({
      where: { id: targetRtId },
      select: { id: true, nomor_rt: true },
    }),
  ]);

  if (!rtRow) {
    throw new AppError(404, "Wilayah RT tidak ditemukan.", "RT_NOT_FOUND");
  }

  const now = new Date();
  const updated = await prisma.sireneLog.updateMany({
    where: {
      rt_id: targetRtId,
      status: "ACTIVE",
    },
    data: {
      status: "DEACTIVATED",
      deactivated_at: now,
      deactivated_by_user_id: actor.id,
    },
  });

  const hardware = await dispatchSwitchToRtDevices(targetRtId, false);
  const actorName = actorRow?.nama_lengkap || actor.name || "Pengurus/Warga";
  const rtLabel = String(rtRow.nomor_rt).padStart(2, "0");

  try {
    await publishSireneEvent({
      action: "DEACTIVATE",
      rtId: targetRtId,
      triggeredByName: actorName,
      timestamp: now.toISOString(),
    });
  } catch (error) {
    console.error("[Sirene] Gagal publish event DEACTIVATE ke Redis:", error);
  }

  if (updated.count > 0) {
    void sendPushToRt(targetRtId, {
      title: `Sirine RT ${rtLabel} Dimatikan`,
      body: `Sirine darurat telah dimatikan oleh ${actorName}.`,
      url: "/sirine/riwayat",
      tag: `sirene-rt-${targetRtId}`,
    }).catch((err) => {
      console.error("[WebPush] Gagal mengirim notif deaktivasi sirine:", err);
    });
  }

  return {
    deactivatedCount: updated.count,
    hardware,
  };
}

export async function listSireneLogs(
  actor: SessionActor
): Promise<SireneLogDto[]> {
  const isRwWide =
    actor.role === "RW" ||
    actor.role === "SEKRETARIS" ||
    actor.role === "BENDAHARA";

  const rows = await prisma.sireneLog.findMany({
    where: isRwWide ? undefined : { rt_id: actor.rtId },
    orderBy: { triggered_at: "desc" },
    take: 50,
    select: SIRENE_LOG_SELECT,
  });

  return rows.map(serializeLog);
}
