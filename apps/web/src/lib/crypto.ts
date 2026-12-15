import crypto from "node:crypto";
import { AppError } from "@/lib/api-response";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const VERSION_PREFIX = "v1";

function getEncryptionKeyBuffer(): Buffer {
  const rawKey = process.env.TUYA_TOKEN_ENCRYPTION_KEY?.trim();
  if (!rawKey) {
    throw new AppError(
      500,
      "Kunci enkripsi token Tuya (TUYA_TOKEN_ENCRYPTION_KEY) belum dikonfigurasi.",
      "CRYPTO_CONFIG_ERROR"
    );
  }

  let keyBuffer: Buffer;
  if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
    keyBuffer = Buffer.from(rawKey, "hex");
  } else {
    keyBuffer = Buffer.from(rawKey, "base64");
  }

  if (keyBuffer.byteLength !== 32) {
    throw new AppError(
      500,
      "TUYA_TOKEN_ENCRYPTION_KEY harus berupa tepat 32 byte (64 karakter hex atau base64 32 byte).",
      "CRYPTO_CONFIG_ERROR"
    );
  }

  return keyBuffer;
}

export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKeyBuffer();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    VERSION_PREFIX,
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

export function decryptSecret(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== VERSION_PREFIX) {
    throw new AppError(
      500,
      "Format token terenkripsi tidak valid.",
      "DECRYPT_ERROR"
    );
  }

  const key = getEncryptionKeyBuffer();
  const iv = Buffer.from(parts[1], "base64");
  const authTag = Buffer.from(parts[2], "base64");
  const ciphertext = Buffer.from(parts[3], "base64");

  if (iv.byteLength !== IV_LENGTH || authTag.byteLength !== AUTH_TAG_LENGTH) {
    throw new AppError(
      500,
      "Metadata enkripsi token tidak valid.",
      "DECRYPT_ERROR"
    );
  }

  try {
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    throw new AppError(
      500,
      "Gagal mendekripsi token perangkat Tuya.",
      "DECRYPT_ERROR"
    );
  }
}
