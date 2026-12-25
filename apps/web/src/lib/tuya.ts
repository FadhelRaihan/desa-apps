import crypto from "node:crypto";
import { AppError } from "@/lib/api-response";

const TUYA_TIMEOUT_MS = 10_000;
const CLOUD_TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;

const globalForTuya = globalThis as unknown as {
  tuyaCloudToken:
    | { accessToken: string; expiresAtMs: number; clientId: string }
    | undefined;
};

export interface TuyaOAuthTokenResult {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  uid: string;
}

export interface TuyaDeviceSummary {
  id: string;
  name: string;
  online: boolean;
  category: string;
  productName: string;
}

interface TuyaConfig {
  baseUrl: string;
  oauthAuthorizeUrl: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

function getTuyaConfig(): TuyaConfig {
  const baseUrl = (
    process.env.TUYA_BASE_URL?.trim() || "https://openapi.tuyaus.com"
  ).replace(/\/+$/, "");
  const oauthAuthorizeUrl =
    process.env.TUYA_OAUTH_AUTHORIZE_URL?.trim() ||
    "https://auth.tuya.com/authorize";
  const clientId = process.env.TUYA_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.TUYA_CLIENT_SECRET?.trim() || "";
  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000"
  ).replace(/\/+$/, "");
  const redirectUri =
    process.env.TUYA_REDIRECT_URI?.trim() ||
    `${appUrl}/api/devices/tuya/callback`;

  if (!clientId || !clientSecret) {
    throw new AppError(
      503,
      "Integrasi Tuya Smart Life belum dikonfigurasi pada server.",
      "TUYA_NOT_CONFIGURED"
    );
  }

  return {
    baseUrl,
    oauthAuthorizeUrl,
    clientId,
    clientSecret,
    redirectUri,
  };
}

export function isTuyaConfigured(): boolean {
  return Boolean(
    process.env.TUYA_CLIENT_ID?.trim() &&
      process.env.TUYA_CLIENT_SECRET?.trim()
  );
}

function buildCanonicalPath(pathWithQuery: string): string {
  const [pathname, rawQuery] = pathWithQuery.split("?");
  if (!rawQuery) {
    return pathname;
  }

  const params = new URLSearchParams(rawQuery);
  const sortedEntries = [...params.entries()].sort(([a], [b]) =>
    a.localeCompare(b)
  );
  const sortedQuery = sortedEntries
    .map(([key, value]) => `${key}=${value}`)
    .join("&");

  return sortedQuery ? `${pathname}?${sortedQuery}` : pathname;
}

function signTuyaHeaders(params: {
  config: TuyaConfig;
  method: "GET" | "POST";
  pathWithQuery: string;
  bodyText: string;
  accessToken?: string;
}): Record<string, string> {
  const t = String(Date.now());
  const nonce = crypto.randomUUID().replace(/-/g, "");
  const bodyHash = crypto
    .createHash("sha256")
    .update(params.bodyText, "utf8")
    .digest("hex");
  const canonicalPath = buildCanonicalPath(params.pathWithQuery);
  const stringToSign = [params.method, bodyHash, "", canonicalPath].join("\n");

  const signPayload =
    params.config.clientId +
    (params.accessToken ?? "") +
    t +
    nonce +
    stringToSign;

  const sign = crypto
    .createHmac("sha256", params.config.clientSecret)
    .update(signPayload, "utf8")
    .digest("hex")
    .toUpperCase();

  return {
    client_id: params.config.clientId,
    t,
    sign,
    sign_method: "HMAC-SHA256",
    nonce,
    ...(params.accessToken ? { access_token: params.accessToken } : {}),
    ...(params.bodyText ? { "Content-Type": "application/json" } : {}),
  };
}

function mapTuyaError(
  status: number,
  code: number | undefined,
  msg: string | undefined
): AppError {
  const normalizedMsg = (msg ?? "").toLowerCase();

  if (
    code === 2001 ||
    normalizedMsg.includes("offline") ||
    normalizedMsg.includes("device is not online")
  ) {
    return new AppError(
      502,
      "Perangkat sirine sedang offline (terputus dari Wi-Fi atau aliran listrik). Periksa listrik dan koneksi Wi-Fi perangkat.",
      "TUYA_DEVICE_OFFLINE"
    );
  }

  if (
    code === 1106 ||
    code === 28841002 ||
    code === 28841001 ||
    normalizedMsg.includes("permission deny") ||
    normalizedMsg.includes("no permissions")
  ) {
    return new AppError(
      502,
      "Akses Tuya Cloud ditolak atau masa aktif IoT Core berakhir. Periksa perpanjangan layanan di Tuya Developer Platform.",
      "TUYA_PERMISSION_DENIED"
    );
  }

  if (code === 1010 || normalizedMsg.includes("token invalid")) {
    globalForTuya.tuyaCloudToken = undefined;
    return new AppError(
      502,
      "Token Tuya Cloud kedaluwarsa. Silakan ulangi aksi sekali lagi.",
      "TUYA_TOKEN_EXPIRED"
    );
  }

  if (code === 2008 || code === 2009 || normalizedMsg.includes("not exist")) {
    return new AppError(
      404,
      "Perangkat sirine tidak ditemukan di proyek Tuya Cloud. Pastikan perangkat masih terhubung di aplikasi Smart Life RW.",
      "TUYA_DEVICE_NOT_FOUND"
    );
  }

  return new AppError(
    502,
    `Tuya OpenAPI gagal (${code ?? status}): ${msg ?? "Permintaan ditolak"}`,
    "TUYA_API_ERROR"
  );
}

async function tuyaRequest<T>(params: {
  method: "GET" | "POST";
  pathWithQuery: string;
  body?: unknown;
  accessToken?: string;
}): Promise<T> {
  const config = getTuyaConfig();
  const bodyText =
    params.body !== undefined ? JSON.stringify(params.body) : "";
  const headers = signTuyaHeaders({
    config,
    method: params.method,
    pathWithQuery: params.pathWithQuery,
    bodyText,
    accessToken: params.accessToken,
  });

  let response: Response;
  try {
    response = await fetch(`${config.baseUrl}${params.pathWithQuery}`, {
      method: params.method,
      headers,
      ...(bodyText ? { body: bodyText } : {}),
      signal: AbortSignal.timeout(TUYA_TIMEOUT_MS),
    });
  } catch (error) {
    const errName = (error as { name?: string })?.name;
    if (errName === "TimeoutError" || errName === "AbortError") {
      throw new AppError(
        504,
        "Server Tuya tidak merespons (timeout). Periksa koneksi internet lalu coba lagi.",
        "TUYA_TIMEOUT"
      );
    }
    throw new AppError(
      502,
      "Gagal terhubung ke server Tuya Cloud. Periksa jaringan internet server.",
      "TUYA_NETWORK_ERROR"
    );
  }

  const payload = (await response.json()) as {
    success?: boolean;
    code?: number;
    msg?: string;
    result?: T;
  };

  if (!response.ok || !payload.success || payload.result === undefined) {
    throw mapTuyaError(response.status, payload.code, payload.msg);
  }

  return payload.result;
}

export async function getTuyaDeviceOnlineStatus(
  accessToken: string,
  deviceId: string
): Promise<boolean | null> {
  const encodedId = encodeURIComponent(deviceId);
  const paths = [
    `/v1.0/iot-03/devices/${encodedId}`,
    `/v1.0/devices/${encodedId}`,
  ];

  for (const pathWithQuery of paths) {
    try {
      const info = await tuyaRequest<{ online?: boolean; is_online?: boolean }>({
        method: "GET",
        pathWithQuery,
        accessToken,
      });
      return Boolean(info.is_online ?? info.online);
    } catch {
      // Coba endpoint berikutnya
    }
  }

  return null;
}

export function buildTuyaAuthorizeUrl(state: string): string {
  const config = getTuyaConfig();
  const url = new URL(config.oauthAuthorizeUrl);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeTuyaOAuthCode(
  code: string
): Promise<TuyaOAuthTokenResult> {
  const result = await tuyaRequest<{
    access_token: string;
    refresh_token: string;
    expire_time: number;
    uid: string;
  }>({
    method: "GET",
    pathWithQuery: `/v1.0/token?code=${encodeURIComponent(code)}&grant_type=2`,
  });

  return {
    accessToken: result.access_token,
    refreshToken: result.refresh_token,
    expiresAt: new Date(Date.now() + Math.max(60, result.expire_time) * 1000),
    uid: result.uid,
  };
}

export async function refreshTuyaAccessToken(
  refreshToken: string
): Promise<Omit<TuyaOAuthTokenResult, "uid">> {
  const result = await tuyaRequest<{
    access_token: string;
    refresh_token: string;
    expire_time: number;
  }>({
    method: "GET",
    pathWithQuery: `/v1.0/token/${encodeURIComponent(refreshToken)}`,
  });

  return {
    accessToken: result.access_token,
    refreshToken: result.refresh_token,
    expiresAt: new Date(Date.now() + Math.max(60, result.expire_time) * 1000),
  };
}

export async function getTuyaCloudAccessToken(): Promise<string> {
  const config = getTuyaConfig();
  const cached = globalForTuya.tuyaCloudToken;
  if (
    cached &&
    cached.clientId === config.clientId &&
    cached.expiresAtMs > Date.now() + CLOUD_TOKEN_REFRESH_BUFFER_MS
  ) {
    return cached.accessToken;
  }

  const result = await tuyaRequest<{
    access_token: string;
    expire_time: number;
  }>({
    method: "GET",
    pathWithQuery: "/v1.0/token?grant_type=1",
  });

  globalForTuya.tuyaCloudToken = {
    clientId: config.clientId,
    accessToken: result.access_token,
    expiresAtMs: Date.now() + Math.max(60, result.expire_time) * 1000,
  };

  return result.access_token;
}

interface RawTuyaDeviceRecord {
  id: string;
  name?: string;
  customName?: string;
  online?: boolean;
  isOnline?: boolean;
  category?: string;
  product_name?: string;
  productName?: string;
}

function normalizeTuyaDevices(
  rawList: RawTuyaDeviceRecord[]
): TuyaDeviceSummary[] {
  const byId = new Map<string, TuyaDeviceSummary>();
  for (const item of rawList) {
    if (!item?.id || byId.has(item.id)) {
      continue;
    }
    byId.set(item.id, {
      id: item.id,
      name: item.customName || item.name || "Smart Breaker",
      online: Boolean(item.isOnline ?? item.online),
      category: item.category || "-",
      productName: item.productName || item.product_name || "Tuya Smart Device",
    });
  }
  return [...byId.values()];
}

export async function listTuyaCloudDevices(
  accessToken: string
): Promise<TuyaDeviceSummary[]> {
  let lastError: unknown = null;

  try {
    const v2Result = await tuyaRequest<
      | RawTuyaDeviceRecord[]
      | { list?: RawTuyaDeviceRecord[]; devices?: RawTuyaDeviceRecord[] }
    >({
      method: "GET",
      pathWithQuery: "/v2.0/cloud/thing/device?page_size=20",
      accessToken,
    });

    const rawV2 = Array.isArray(v2Result)
      ? v2Result
      : v2Result.list ?? v2Result.devices ?? [];
    if (rawV2.length > 0) {
      return normalizeTuyaDevices(rawV2);
    }
  } catch (error) {
    lastError = error;
  }

  try {
    const v1Result = await tuyaRequest<
      RawTuyaDeviceRecord[] | { devices?: RawTuyaDeviceRecord[] }
    >({
      method: "GET",
      pathWithQuery: "/v1.0/iot-01/associated-users/devices?size=20",
      accessToken,
    });

    const rawV1 = Array.isArray(v1Result)
      ? v1Result
      : v1Result.devices ?? [];
    if (rawV1.length > 0 || lastError === null) {
      return normalizeTuyaDevices(rawV1);
    }
  } catch (error) {
    lastError = error;
  }

  if (lastError) {
    throw lastError;
  }

  return [];
}

export async function listTuyaUserDevices(
  accessToken: string,
  uid: string
): Promise<TuyaDeviceSummary[]> {
  const result = await tuyaRequest<RawTuyaDeviceRecord[]>({
    method: "GET",
    pathWithQuery: `/v1.0/users/${encodeURIComponent(uid)}/devices`,
    accessToken,
  });

  return normalizeTuyaDevices(result);
}

async function detectSwitchDpCode(
  accessToken: string,
  deviceId: string
): Promise<string> {
  const encodedId = encodeURIComponent(deviceId);
  const paths = [
    `/v1.0/iot-03/devices/${encodedId}/status`,
    `/v1.0/devices/${encodedId}/status`,
  ];

  for (const pathWithQuery of paths) {
    try {
      const statuses = await tuyaRequest<Array<{ code: string; value: unknown }>>({
        method: "GET",
        pathWithQuery,
        accessToken,
      });

      const exactMatch = statuses.find(
        (s) =>
          typeof s.value === "boolean" &&
          (s.code === "switch_1" || s.code === "switch" || s.code === "switch_led")
      );
      if (exactMatch) {
        return exactMatch.code;
      }

      const prefixMatch = statuses.find(
        (s) => typeof s.value === "boolean" && s.code.startsWith("switch")
      );
      if (prefixMatch) {
        return prefixMatch.code;
      }
    } catch {
      // Coba endpoint status berikutnya
    }
  }

  return "switch_1";
}

export async function sendTuyaSwitchCommand(
  accessToken: string,
  deviceId: string,
  turnOn: boolean
): Promise<boolean> {
  const encodedId = encodeURIComponent(deviceId);
  const iot03Path = `/v1.0/iot-03/devices/${encodedId}/commands`;
  const v1Path = `/v1.0/devices/${encodedId}/commands`;

  try {
    return await tuyaRequest<boolean>({
      method: "POST",
      pathWithQuery: iot03Path,
      accessToken,
      body: {
        commands: [{ code: "switch_1", value: turnOn }],
      },
    });
  } catch (primaryError) {
    const detectedCode = await detectSwitchDpCode(accessToken, deviceId);
    const body = { commands: [{ code: detectedCode, value: turnOn }] };

    if (detectedCode !== "switch_1") {
      try {
        return await tuyaRequest<boolean>({
          method: "POST",
          pathWithQuery: iot03Path,
          accessToken,
          body,
        });
      } catch {
        // Lanjut fallback endpoint v1
      }
    }

    try {
      return await tuyaRequest<boolean>({
        method: "POST",
        pathWithQuery: v1Path,
        accessToken,
        body,
      });
    } catch {
      throw primaryError;
    }
  }
}
