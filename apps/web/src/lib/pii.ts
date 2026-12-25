import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const PII_PREFIX = "pii1";

let warnedFallbackKey = false;

function getPiiKeyBuffer(): Buffer {
  const rawKey = process.env.DATA_ENCRYPTION_KEY?.trim();
  if (rawKey) {
    const keyBuffer = /^[0-9a-fA-F]{64}$/.test(rawKey)
      ? Buffer.from(rawKey, "hex")
      : Buffer.from(rawKey, "base64");

    if (keyBuffer.byteLength === 32) {
      return keyBuffer;
    }

    console.warn(
      "[PII] DATA_ENCRYPTION_KEY tidak valid (harus 32 byte hex/base64). Menggunakan fallback derivasi dari AUTH_SECRET."
    );
  } else if (!warnedFallbackKey) {
    warnedFallbackKey = true;
    console.warn(
      "[PII] DATA_ENCRYPTION_KEY belum diatur di .env. Gunakan kunci khusus 64 karakter hex untuk produksi/uji coba warga."
    );
  }

  const secret = process.env.AUTH_SECRET?.trim() || "desa-apps-local-dev-secret";
  return crypto
    .createHash("sha256")
    .update(`desa-apps-pii-v1:${secret}`, "utf8")
    .digest();
}

export function isEncryptedPii(value: string | null | undefined): boolean {
  return Boolean(value && value.startsWith(`${PII_PREFIX}:`));
}

/**
 * Mengenkripsi data pribadi (NIK, No. KK, No. HP) menggunakan AES-256-GCM.
 */
export function encryptPii(plaintext: string): string {
  const normalized = plaintext.trim();
  if (!normalized || isEncryptedPii(normalized)) {
    return normalized;
  }

  const key = getPiiKeyBuffer();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(normalized, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    PII_PREFIX,
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

export function encryptPiiNullable(
  plaintext: string | null | undefined
): string | null {
  if (!plaintext) {
    return null;
  }
  const trimmed = plaintext.trim();
  return trimmed ? encryptPii(trimmed) : null;
}

/**
 * Mendekripsi data pribadi berawalan `pii1:`. Data lama berbentuk plaintext dikembalikan apa adanya
 * untuk kompatibilitas mundur selama masa transisi migrasi.
 */
export function decryptPii(
  value: string | null | undefined
): string | null {
  if (!value) {
    return null;
  }
  if (!isEncryptedPii(value)) {
    return value;
  }

  const parts = value.split(":");
  if (parts.length !== 4) {
    return value;
  }

  const iv = Buffer.from(parts[1], "base64");
  const authTag = Buffer.from(parts[2], "base64");
  const ciphertext = Buffer.from(parts[3], "base64");

  if (iv.byteLength !== IV_LENGTH || authTag.byteLength !== AUTH_TAG_LENGTH) {
    return value;
  }

  try {
    const key = getPiiKeyBuffer();
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch (error) {
    console.error("[PII] Gagal mendekripsi data PII:", error);
    return value;
  }
}

/**
 * Menghitung blind index deterministik HMAC-SHA256 untuk pencarian & constraint unique di DB.
 */
export function computePiiHash(value: string): string {
  const key = getPiiKeyBuffer();
  return crypto
    .createHmac("sha256", key)
    .update(value.trim(), "utf8")
    .digest("hex");
}

export function maskNik(value: string | null | undefined): string {
  const plain = decryptPii(value);
  if (!plain) {
    return "-";
  }
  if (plain.length <= 8) {
    return plain;
  }
  return `${plain.slice(0, 4)}${"*".repeat(plain.length - 8)}${plain.slice(-4)}`;
}

export function maskNoKk(value: string | null | undefined): string {
  return maskNik(value);
}

export function maskPhone(value: string | null | undefined): string {
  const plain = decryptPii(value);
  if (!plain) {
    return "-";
  }
  if (plain.length <= 6) {
    return plain;
  }
  return `${plain.slice(0, 4)}****${plain.slice(-3)}`;
}
