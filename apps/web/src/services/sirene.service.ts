import crypto from "node:crypto";
import type { Prisma, SireneStatus } from "@prisma/client";
import { AppError } from "@/lib/api-response";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { decryptPii, maskNoKk } from "@/lib/pii";
import { prisma } from "@/lib/prisma";
import type { SessionActor } from "@/lib/rbac";
import { recordSecurityAudit } from "@/lib/security-audit";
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
  getTuyaCloudAccessToken,
  getTuyaDeviceOnlineStatus,
  isTuyaConfigured,
  listTuyaCloudDevices,
  listTuyaUserDevices,
  refreshTuyaAccessToken,
  sendTuyaSwitchCommand,
  type TuyaDeviceSummary,
} from "@/lib/tuya";
import {
  isSireneManager,
  type RegisterSireneDeviceInput,
} from "@/lib/validators/sirene";
import { sendPushToRt } from "@/lib/web-push";

const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;
const CLOUD_AUTH_MARKER = "__CLOUD_PROJECT_AUTH__";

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
  rt_id: string;
  rt_nomor: number;
  kk_id: string;
  kk_no_kk: string;
  kk_alamat: string;
  kk_kepala_name: string;
  owner_name: string;
}

export interface MyKkSireneDeviceDto {
  id: string;
  device_name: string;
  is_online: boolean;
  last_seen_at: string | null;
}

export interface RtMappingOptionDto {
  id: string;
  nomor_rt: number;
  kkList: Array<{
    id: string;
    no_kk: string;
    alamat_lengkap: string;
    kepala_keluarga_name: string;
  }>;
}

export interface CloudDevicesDiscoveryDto {
  devices: TuyaDeviceSummary[];
  totalCloudDevices: number;
  alreadyMappedCount: number;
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

export interface DeviceDispatchResult {
  deviceId: string;
  deviceName: string;
  ok: boolean;
  errorMessage?: string;
}

export interface HardwareDispatchSummary {
  totalDevices: number;
  succeededDevices: number;
  failedDevices: number;
  tuyaConfigured: boolean;
  deviceResults: DeviceDispatchResult[];
  warningMessage: string | null;
}

export interface RtSireneHealthSummaryDto {
  totalDevices: number;
  onlineDevices: number;
  offlineDevices: number;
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

const SIRENE_DEVICE_SELECT = {
  id: true,
  device_name: true,
  tuya_device_id: true,
  is_online: true,
  last_seen_at: true,
  created_at: true,
  rt_id: true,
  kk_id: true,
  rt: { select: { nomor_rt: true } },
  user: { select: { nama_lengkap: true } },
  kk: {
    select: {
      no_kk: true,
      alamat_lengkap: true,
      users: {
        where: { hubungan_kk: "KEPALA_KELUARGA" },
        take: 1,
        select: { nama_lengkap: true },
      },
    },
  },
} satisfies Prisma.SireneDeviceSelect;

type SireneDeviceRow = Prisma.SireneDeviceGetPayload<{
  select: typeof SIRENE_DEVICE_SELECT;
}>;

function serializeDevice(device: SireneDeviceRow): SireneDeviceDto {
  return {
    id: device.id,
    device_name: device.device_name,
    tuya_device_id: device.tuya_device_id,
    is_online: device.is_online,
    last_seen_at: device.last_seen_at?.toISOString() ?? null,
    created_at: device.created_at.toISOString(),
    rt_id: device.rt_id,
    rt_nomor: device.rt.nomor_rt,
    kk_id: device.kk_id,
    kk_no_kk: maskNoKk(decryptPii(device.kk.no_kk)),
    kk_alamat: device.kk.alamat_lengkap,
    kk_kepala_name:
      device.kk.users[0]?.nama_lengkap ?? device.user.nama_lengkap,
    owner_name: device.user.nama_lengkap,
  };
}

function assertSireneManager(actor: SessionActor) {
  if (!isSireneManager(actor.role)) {
    throw new AppError(
      403,
      "Hanya pengurus RW atau Ketua RT yang dapat mengelola perangkat sirine.",
      "FORBIDDEN"
    );
  }
}

export async function listRtKkOptionsForSirene(
  actor: SessionActor
): Promise<RtMappingOptionDto[]> {
  assertSireneManager(actor);

  const rts = await prisma.rT.findMany({
    orderBy: { nomor_rt: "asc" },
    select: {
      id: true,
      nomor_rt: true,
      kartu_keluarga: {
        where: { status: "APPROVED" },
        orderBy: { created_at: "asc" },
        select: {
          id: true,
          no_kk: true,
          alamat_lengkap: true,
          users: {
            where: {
              hubungan_kk: "KEPALA_KELUARGA",
              status_anggota: "APPROVED",
            },
            take: 1,
            select: { nama_lengkap: true },
          },
        },
      },
    },
  });

  return rts.map((rt) => ({
    id: rt.id,
    nomor_rt: rt.nomor_rt,
    kkList: rt.kartu_keluarga.map((kk) => {
      const plainNoKk = decryptPii(kk.no_kk) ?? kk.no_kk;
      return {
        id: kk.id,
        no_kk: maskNoKk(plainNoKk),
        alamat_lengkap: kk.alamat_lengkap,
        kepala_keluarga_name:
          kk.users[0]?.nama_lengkap ?? `KK ${maskNoKk(plainNoKk)}`,
      };
    }),
  }));
}

export async function listMySireneDevices(
  actor: SessionActor
): Promise<SireneDeviceDto[]> {
  assertSireneManager(actor);

  const devices = await prisma.sireneDevice.findMany({
    orderBy: [{ rt: { nomor_rt: "asc" } }, { created_at: "desc" }],
    select: SIRENE_DEVICE_SELECT,
  });

  return devices.map(serializeDevice);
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

export async function listAvailableTuyaCloudDevices(
  actor: SessionActor
): Promise<CloudDevicesDiscoveryDto> {
  assertSireneManager(actor);

  const accessToken = await getTuyaCloudAccessToken();
  const [cloudDevices, mappedDevices] = await Promise.all([
    listTuyaCloudDevices(accessToken),
    prisma.sireneDevice.findMany({ select: { tuya_device_id: true } }),
  ]);

  const mappedSet = new Set(mappedDevices.map((d) => d.tuya_device_id));
  const availableDevices = cloudDevices.filter((d) => !mappedSet.has(d.id));

  return {
    devices: availableDevices,
    totalCloudDevices: cloudDevices.length,
    alreadyMappedCount: cloudDevices.length - availableDevices.length,
  };
}

export async function registerSireneDevice(
  actor: SessionActor,
  input: RegisterSireneDeviceInput
): Promise<SireneDeviceDto> {
  assertSireneManager(actor);

  const targetKk = await prisma.kartuKeluarga.findUnique({
    where: { id: input.kkId },
    select: {
      id: true,
      rt_id: true,
      status: true,
      users: {
        where: {
          hubungan_kk: "KEPALA_KELUARGA",
          status_anggota: "APPROVED",
        },
        take: 1,
        select: { id: true },
      },
    },
  });

  if (!targetKk || targetKk.status !== "APPROVED") {
    throw new AppError(
      400,
      "Kartu Keluarga (KK) tujuan tidak ditemukan atau belum berstatus aktif.",
      "INVALID_KK_TARGET"
    );
  }

  if (targetKk.rt_id !== input.rtId) {
    throw new AppError(
      400,
      "Keluarga (KK) yang dipilih tidak berada pada wilayah RT tersebut.",
      "KK_RT_MISMATCH"
    );
  }

  let matchedDevice: TuyaDeviceSummary | undefined;
  let encryptedAccessToken = CLOUD_AUTH_MARKER;
  let encryptedRefreshToken = CLOUD_AUTH_MARKER;
  let expiresAt = new Date("2099-12-31T00:00:00.000Z");

  if (input.source === "oauth" && input.pendingToken) {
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

    matchedDevice = pending.devices.find((d) => d.id === input.deviceId);
    encryptedAccessToken = pending.encryptedAccessToken;
    encryptedRefreshToken = pending.encryptedRefreshToken;
    expiresAt = new Date(pending.expiresAt);
  } else {
    const cloudToken = await getTuyaCloudAccessToken();
    const cloudDevices = await listTuyaCloudDevices(cloudToken);
    matchedDevice = cloudDevices.find((d) => d.id === input.deviceId);
  }

  if (!matchedDevice) {
    throw new AppError(
      400,
      "Perangkat Smart Breaker yang dipilih tidak ditemukan pada proyek Tuya Anda.",
      "DEVICE_NOT_IN_ACCOUNT"
    );
  }

  const existing = await prisma.sireneDevice.findUnique({
    where: { tuya_device_id: input.deviceId },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(
      409,
      "Perangkat Smart Breaker ini sudah dipetakan ke lokasi lain. Hapus terlebih dahulu jika ingin memindahkan pemetaan.",
      "DEVICE_ALREADY_REGISTERED"
    );
  }

  const now = new Date();
  const saved = await prisma.sireneDevice.create({
    data: {
      user_id: targetKk.users[0]?.id ?? actor.id,
      kk_id: targetKk.id,
      rt_id: targetKk.rt_id,
      device_name: input.deviceName,
      tuya_device_id: input.deviceId,
      tuya_access_token: encryptedAccessToken,
      tuya_refresh_token: encryptedRefreshToken,
      tuya_token_expires_at: expiresAt,
      is_online: matchedDevice.online,
      last_seen_at: now,
    },
    select: SIRENE_DEVICE_SELECT,
  });

  if (input.source === "oauth" && input.pendingToken) {
    await deleteTuyaPendingSession(input.pendingToken);
  }

  return serializeDevice(saved);
}

export async function deleteSireneDevice(
  deviceId: string,
  actor: SessionActor
): Promise<{ deleted: true }> {
  assertSireneManager(actor);

  const existing = await prisma.sireneDevice.findUnique({
    where: { id: deviceId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, "Perangkat sirine tidak ditemukan.", "NOT_FOUND");
  }

  await prisma.sireneDevice.delete({ where: { id: existing.id } });
  recordSecurityAudit({
    actorId: actor.id,
    action: "SIRENE_DEVICE_DELETED",
    targetType: "SireneDevice",
    targetId: existing.id,
  });
  return { deleted: true };
}

async function resolveDeviceAccessToken(
  device: {
    id: string;
    tuya_access_token: string;
    tuya_refresh_token: string;
    tuya_token_expires_at: Date;
  },
  cachedCloudToken?: string
): Promise<string> {
  if (device.tuya_access_token === CLOUD_AUTH_MARKER) {
    return cachedCloudToken ?? getTuyaCloudAccessToken();
  }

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

  return accessToken;
}

async function executeSingleDeviceSwitch(
  device: {
    id: string;
    device_name: string;
    tuya_device_id: string;
    tuya_access_token: string;
    tuya_refresh_token: string;
    tuya_token_expires_at: Date;
  },
  turnOn: boolean
): Promise<{
  deviceId: string;
  deviceName: string;
  turnOn: boolean;
}> {
  if (!isTuyaConfigured()) {
    throw new AppError(
      503,
      "Layanan perangkat sirine Tuya belum diaktifkan pada server.",
      "TUYA_NOT_CONFIGURED"
    );
  }

  try {
    const accessToken = await resolveDeviceAccessToken(device);
    await sendTuyaSwitchCommand(accessToken, device.tuya_device_id, turnOn);

    await prisma.sireneDevice.update({
      where: { id: device.id },
      data: { is_online: true, last_seen_at: new Date() },
    });

    return {
      deviceId: device.id,
      deviceName: device.device_name,
      turnOn,
    };
  } catch (error) {
    if (
      error instanceof AppError &&
      (error.code === "TUYA_DEVICE_OFFLINE" ||
        error.code === "TUYA_DEVICE_NOT_FOUND")
    ) {
      await prisma.sireneDevice
        .update({
          where: { id: device.id },
          data: { is_online: false },
        })
        .catch(() => {});
    }
    throw error;
  }
}

export async function getRtSireneHealthSummary(
  rtId: string
): Promise<RtSireneHealthSummaryDto> {
  const devices = await prisma.sireneDevice.findMany({
    where: { rt_id: rtId },
    select: { is_online: true },
  });

  const onlineDevices = devices.filter((d) => d.is_online).length;
  return {
    totalDevices: devices.length,
    onlineDevices,
    offlineDevices: devices.length - onlineDevices,
    tuyaConfigured: isTuyaConfigured(),
  };
}

export async function syncAllSireneDevicesStatus(
  actor: SessionActor
): Promise<{ checked: number; online: number; offline: number; devices: SireneDeviceDto[] }> {
  assertSireneManager(actor);

  const devices = await prisma.sireneDevice.findMany({
    select: {
      id: true,
      tuya_device_id: true,
      tuya_access_token: true,
      tuya_refresh_token: true,
      tuya_token_expires_at: true,
      is_online: true,
    },
  });

  if (devices.length === 0 || !isTuyaConfigured()) {
    const listed = await listMySireneDevices(actor);
    const online = listed.filter((d) => d.is_online).length;
    return {
      checked: 0,
      online,
      offline: listed.length - online,
      devices: listed,
    };
  }

  const sharedCloudToken = await getTuyaCloudAccessToken().catch(() => undefined);
  await Promise.allSettled(
    devices.map(async (device) => {
      const token = await resolveDeviceAccessToken(device, sharedCloudToken);
      const isOnline = await getTuyaDeviceOnlineStatus(
        token,
        device.tuya_device_id
      );
      if (isOnline !== null) {
        await prisma.sireneDevice.update({
          where: { id: device.id },
          data: {
            is_online: isOnline,
            ...(isOnline ? { last_seen_at: new Date() } : {}),
          },
        });
      }
    })
  );

  const updatedList = await listMySireneDevices(actor);
  const online = updatedList.filter((d) => d.is_online).length;
  return {
    checked: devices.length,
    online,
    offline: updatedList.length - online,
    devices: updatedList,
  };
}

export async function listMyKkSireneDevices(
  kkId: string
): Promise<MyKkSireneDeviceDto[]> {
  const devices = await prisma.sireneDevice.findMany({
    where: { kk_id: kkId },
    orderBy: { created_at: "asc" },
    select: {
      id: true,
      device_name: true,
      is_online: true,
      last_seen_at: true,
    },
  });

  return devices.map((d) => ({
    id: d.id,
    device_name: d.device_name,
    is_online: d.is_online,
    last_seen_at: d.last_seen_at?.toISOString() ?? null,
  }));
}

export async function toggleMyKkSireneDevice(
  deviceId: string,
  turnOn: boolean,
  actor: SessionActor
): Promise<{
  deviceId: string;
  deviceName: string;
  turnOn: boolean;
}> {
  const allowed = await checkRateLimit(
    `ratelimit:sirene:home:${deviceId}`,
    15,
    60
  );
  if (!allowed) {
    throw new AppError(
      429,
      "Terlalu sering menekan tombol sirine rumah. Tunggu sebentar.",
      "RATE_LIMITED"
    );
  }

  const existing = await prisma.sireneDevice.findUnique({
    where: { id: deviceId },
    select: {
      id: true,
      kk_id: true,
      device_name: true,
      tuya_device_id: true,
      tuya_access_token: true,
      tuya_refresh_token: true,
      tuya_token_expires_at: true,
    },
  });

  if (!existing) {
    throw new AppError(404, "Perangkat sirine tidak ditemukan.", "NOT_FOUND");
  }

  if (existing.kk_id !== actor.kkId) {
    throw new AppError(
      403,
      "Anda hanya dapat mengontrol perangkat sirine milik rumah Anda sendiri.",
      "FORBIDDEN"
    );
  }

  return executeSingleDeviceSwitch(existing, turnOn);
}

export async function testSireneDeviceSwitch(
  deviceId: string,
  turnOn: boolean,
  actor: SessionActor
): Promise<{
  deviceId: string;
  deviceName: string;
  turnOn: boolean;
}> {
  assertSireneManager(actor);

  const existing = await prisma.sireneDevice.findUnique({
    where: { id: deviceId },
    select: {
      id: true,
      device_name: true,
      tuya_device_id: true,
      tuya_access_token: true,
      tuya_refresh_token: true,
      tuya_token_expires_at: true,
    },
  });

  if (!existing) {
    throw new AppError(404, "Perangkat sirine tidak ditemukan.", "NOT_FOUND");
  }

  return executeSingleDeviceSwitch(existing, turnOn);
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
      device_name: true,
      tuya_device_id: true,
      tuya_access_token: true,
      tuya_refresh_token: true,
      tuya_token_expires_at: true,
    },
  });

  if (devices.length === 0) {
    return {
      totalDevices: 0,
      succeededDevices: 0,
      failedDevices: 0,
      tuyaConfigured: tuyaReady,
      deviceResults: [],
      warningMessage:
        "Belum ada perangkat sirine fisik yang terhubung di RT ini.",
    };
  }

  if (!tuyaReady) {
    return {
      totalDevices: devices.length,
      succeededDevices: 0,
      failedDevices: devices.length,
      tuyaConfigured: false,
      deviceResults: devices.map((d) => ({
        deviceId: d.id,
        deviceName: d.device_name,
        ok: false,
        errorMessage: "Layanan Tuya Cloud belum diaktifkan di server.",
      })),
      warningMessage:
        "Koneksi Tuya Cloud belum aktif di server sehingga perangkat fisik belum dapat dikontrol.",
    };
  }

  const needsCloudToken = devices.some(
    (d) => d.tuya_access_token === CLOUD_AUTH_MARKER
  );
  const sharedCloudToken = needsCloudToken
    ? await getTuyaCloudAccessToken().catch((error) => {
        console.error("[Tuya] Gagal mengambil cloud access token:", error);
        return undefined;
      })
    : undefined;

  const results = await Promise.allSettled(
    devices.map(async (device) => {
      const accessToken = await resolveDeviceAccessToken(
        device,
        sharedCloudToken
      );
      await sendTuyaSwitchCommand(accessToken, device.tuya_device_id, turnOn);
      await prisma.sireneDevice.update({
        where: { id: device.id },
        data: { is_online: true, last_seen_at: new Date() },
      });
    })
  );

  let succeededDevices = 0;
  let failedDevices = 0;
  const failedNames: string[] = [];
  const deviceResults: DeviceDispatchResult[] = [];

  for (let idx = 0; idx < results.length; idx += 1) {
    const res = results[idx];
    const device = devices[idx];
    if (res.status === "fulfilled") {
      succeededDevices += 1;
      deviceResults.push({
        deviceId: device.id,
        deviceName: device.device_name,
        ok: true,
      });
    } else {
      failedDevices += 1;
      failedNames.push(device.device_name);
      const reasonMsg =
        res.reason instanceof AppError
          ? res.reason.message
          : "Sambungan perangkat terputus atau tidak merespons.";
      deviceResults.push({
        deviceId: device.id,
        deviceName: device.device_name,
        ok: false,
        errorMessage: reasonMsg,
      });
      await prisma.sireneDevice
        .update({
          where: { id: device.id },
          data: { is_online: false },
        })
        .catch(() => {});
      console.error(
        `[Tuya] Gagal kontrol perangkat ${device.tuya_device_id}:`,
        res.reason
      );
    }
  }

  const warningMessage =
    failedDevices > 0
      ? `${failedDevices} perangkat sirine fisik tidak merespons / terputus: ${failedNames.join(", ")}.`
      : null;

  return {
    totalDevices: devices.length,
    succeededDevices,
    failedDevices,
    tuyaConfigured: tuyaReady,
    deviceResults,
    warningMessage,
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

  // Opsi B (Hybrid): Blokir jika belum ada perangkat sama sekali di RT ini.
  // Jika sudah ada perangkat namun terputus/offline, alarm HP se-RT tetap aktif disertai peringatan.
  const rtDeviceCount = await prisma.sireneDevice.count({
    where: { rt_id: user.rt_id },
  });
  if (rtDeviceCount === 0) {
    throw new AppError(
      400,
      "Belum ada perangkat sirine yang terhubung di RT ini. Hubungi pengurus RT/RW untuk memasangkan perangkat terlebih dahulu.",
      "NO_SIRENE_DEVICE"
    );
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

  recordSecurityAudit({
    actorId: actor.id,
    action: "SIRENE_TRIGGERED",
    targetType: "SireneLog",
    targetId: activeLog.id,
    metadata: {
      rtId: user.rt_id,
      totalDevices: hardware.totalDevices,
      succeededDevices: hardware.succeededDevices,
      failedDevices: hardware.failedDevices,
    },
  });

  try {
    await publishSireneEvent({
      action: "ACTIVATE",
      rtId: user.rt_id,
      triggeredByName: activeLog.triggered_by.nama_lengkap,
      timestamp: activeLog.triggered_at.toISOString(),
      ...(hardware.warningMessage
        ? { hardwareWarning: hardware.warningMessage }
        : {}),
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
