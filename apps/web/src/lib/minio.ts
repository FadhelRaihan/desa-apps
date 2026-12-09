import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { AppError } from "@/lib/api-response";

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "",
]);

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

const globalForMinio = globalThis as unknown as {
  minioClient: S3Client | undefined;
  minioVerifiedBuckets: Set<string> | undefined;
};

function getMinioClient(): S3Client {
  const accessKeyId = process.env.MINIO_ROOT_USER?.trim();
  const secretAccessKey = process.env.MINIO_ROOT_PASSWORD?.trim();

  if (!accessKeyId || !secretAccessKey) {
    throw new AppError(
      500,
      "Konfigurasi penyimpanan berkas belum lengkap.",
      "STORAGE_CONFIG_ERROR"
    );
  }

  if (!globalForMinio.minioClient) {
    const protocol = process.env.MINIO_USE_SSL === "true" ? "https" : "http";
    const endpointHost = process.env.MINIO_ENDPOINT?.trim() || "localhost";
    const endpointPort = process.env.MINIO_PORT?.trim() || "9000";

    globalForMinio.minioClient = new S3Client({
      endpoint: `${protocol}://${endpointHost}:${endpointPort}`,
      region: "us-east-1",
      forcePathStyle: true,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }

  return globalForMinio.minioClient;
}

function getVerifiedBuckets(): Set<string> {
  if (!globalForMinio.minioVerifiedBuckets) {
    globalForMinio.minioVerifiedBuckets = new Set<string>();
  }
  return globalForMinio.minioVerifiedBuckets;
}

export function getPrivateBucketName(): string {
  return process.env.MINIO_BUCKET_PRIVATE?.trim() || "surat-privat";
}

export function getPublicBucketName(): string {
  return process.env.MINIO_BUCKET_PUBLIC?.trim() || "rw-publik";
}

function isS3NotFoundError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const err = error as {
    name?: string;
    Code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    err.$metadata?.httpStatusCode === 404 ||
    err.name === "NotFound" ||
    err.name === "NoSuchBucket" ||
    err.name === "NoSuchKey" ||
    err.Code === "NoSuchBucket" ||
    err.Code === "NoSuchKey"
  );
}

export async function ensureBucketExists(
  bucketName: string,
  options?: { publicRead?: boolean }
): Promise<void> {
  const verifiedBuckets = getVerifiedBuckets();
  const cacheKey = `${bucketName}:${options?.publicRead ? "public" : "private"}`;
  if (verifiedBuckets.has(cacheKey)) {
    return;
  }

  const client = getMinioClient();
  let createdNow = false;

  try {
    await client.send(new HeadBucketCommand({ Bucket: bucketName }));
  } catch (error) {
    if (!isS3NotFoundError(error)) {
      throw new AppError(
        502,
        "Gagal terhubung ke layanan penyimpanan berkas.",
        "STORAGE_UNAVAILABLE"
      );
    }

    try {
      await client.send(new CreateBucketCommand({ Bucket: bucketName }));
      createdNow = true;
    } catch (createError) {
      const code = (createError as { name?: string; Code?: string })?.name;
      if (code !== "BucketAlreadyOwnedByYou" && code !== "BucketAlreadyExists") {
        throw new AppError(
          502,
          "Gagal menyiapkan bucket penyimpanan berkas.",
          "STORAGE_BUCKET_ERROR"
        );
      }
    }
  }

  // Bucket privat tidak pernah diberi policy public-read.
  if (options?.publicRead === true && createdNow) {
    const publicReadPolicy = JSON.stringify({
      Version: "2012-10-17",
      Statement: [
        {
          Effect: "Allow",
          Principal: { AWS: ["*"] },
          Action: ["s3:GetObject"],
          Resource: [`arn:aws:s3:::${bucketName}/*`],
        },
      ],
    });

    await client.send(
      new PutBucketPolicyCommand({
        Bucket: bucketName,
        Policy: publicReadPolicy,
      })
    );
  }

  verifiedBuckets.add(cacheKey);
}

export interface ValidatedDocument {
  buffer: Buffer;
  contentType: "application/pdf" | "image/jpeg" | "image/png";
  ext: "pdf" | "jpg" | "png";
  size: number;
}

function detectDocumentMagicBytes(
  buffer: Buffer
): { contentType: ValidatedDocument["contentType"]; ext: ValidatedDocument["ext"] } | null {
  if (buffer.byteLength >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return { contentType: "application/pdf", ext: "pdf" };
  }

  if (
    buffer.byteLength >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { contentType: "image/jpeg", ext: "jpg" };
  }

  if (
    buffer.byteLength >= PNG_SIGNATURE.length &&
    PNG_SIGNATURE.every((byte, idx) => buffer[idx] === byte)
  ) {
    return { contentType: "image/png", ext: "png" };
  }

  return null;
}

/**
 * Validasi berkas unggahan di server berdasarkan ukuran, MIME, dan magic bytes.
 */
async function validateUploadedFile(
  file: File,
  options: {
    maxBytes: number;
    maxLabel: string;
    allowedTypes: ReadonlyArray<ValidatedDocument["contentType"]>;
    formatMessage: string;
  }
): Promise<ValidatedDocument> {
  if (file.size <= 0) {
    throw new AppError(400, "Berkas tidak boleh kosong.", "EMPTY_FILE");
  }

  if (file.size > options.maxBytes) {
    throw new AppError(
      400,
      `Ukuran berkas maksimal ${options.maxLabel}.`,
      "FILE_TOO_LARGE"
    );
  }

  const normalizedMime = file.type.toLowerCase().trim();
  if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
    throw new AppError(400, options.formatMessage, "INVALID_FILE_TYPE");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.byteLength === 0) {
    throw new AppError(400, "Berkas tidak boleh kosong.", "EMPTY_FILE");
  }
  if (buffer.byteLength > options.maxBytes) {
    throw new AppError(
      400,
      `Ukuran berkas maksimal ${options.maxLabel}.`,
      "FILE_TOO_LARGE"
    );
  }

  const detected = detectDocumentMagicBytes(buffer);
  if (!detected || !options.allowedTypes.includes(detected.contentType)) {
    throw new AppError(400, options.formatMessage, "INVALID_FILE_TYPE");
  }

  // Pastikan MIME (jika dikirim) selaras dengan magic bytes untuk mencegah spoofing.
  if (normalizedMime) {
    const isPdfMatch =
      detected.contentType === "application/pdf" && normalizedMime === "application/pdf";
    const isJpgMatch =
      detected.contentType === "image/jpeg" &&
      (normalizedMime === "image/jpeg" || normalizedMime === "image/jpg");
    const isPngMatch =
      detected.contentType === "image/png" && normalizedMime === "image/png";

    if (!isPdfMatch && !isJpgMatch && !isPngMatch) {
      throw new AppError(
        400,
        "Isi berkas tidak sesuai dengan format yang dipilih.",
        "INVALID_FILE_TYPE"
      );
    }
  }

  return {
    buffer,
    contentType: detected.contentType,
    ext: detected.ext,
    size: buffer.byteLength,
  };
}

/**
 * Validasi tipe berkas PDF/JPG/PNG berdasarkan ukuran, MIME, dan magic bytes di server.
 */
export async function validateUploadedDocument(
  file: File
): Promise<ValidatedDocument> {
  return validateUploadedFile(file, {
    maxBytes: MAX_FILE_SIZE_BYTES,
    maxLabel: "10MB",
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    formatMessage: "Format berkas harus PDF, JPG, atau PNG.",
  });
}

/**
 * Validasi gambar JPG/PNG untuk thumbnail berita (maks. 5MB).
 */
export async function validateUploadedImage(
  file: File
): Promise<ValidatedDocument> {
  return validateUploadedFile(file, {
    maxBytes: MAX_IMAGE_SIZE_BYTES,
    maxLabel: "5MB",
    allowedTypes: ["image/jpeg", "image/png"],
    formatMessage: "Format gambar harus JPG atau PNG.",
  });
}

/**
 * Validasi dokumen PDF resmi (maks. 10MB).
 */
export async function validateUploadedPdf(
  file: File
): Promise<ValidatedDocument> {
  return validateUploadedFile(file, {
    maxBytes: MAX_FILE_SIZE_BYTES,
    maxLabel: "10MB",
    allowedTypes: ["application/pdf"],
    formatMessage: "Format berkas lampiran resmi harus PDF.",
  });
}

export function toPublicMediaUrl(
  objectKey: string | null | undefined
): string | null {
  if (!objectKey) {
    return null;
  }
  return `/api/media/${objectKey}`;
}

export async function uploadPrivateObject(params: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<void> {
  const bucket = getPrivateBucketName();
  await ensureBucketExists(bucket, { publicRead: false });

  const client = getMinioClient();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
    })
  );
}

export async function uploadPublicObject(params: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<void> {
  const bucket = getPublicBucketName();
  await ensureBucketExists(bucket, { publicRead: true });

  const client = getMinioClient();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
    })
  );
}

async function getBucketObject(
  bucket: string,
  key: string,
  notFoundMessage: string
): Promise<{
  buffer: Buffer;
  contentType: string;
}> {
  const client = getMinioClient();

  try {
    const response = await client.send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: key,
      })
    );

    if (!response.Body) {
      throw new AppError(404, notFoundMessage, "FILE_NOT_FOUND");
    }

    const bytes = await response.Body.transformToByteArray();
    return {
      buffer: Buffer.from(bytes),
      contentType: response.ContentType || "application/octet-stream",
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (isS3NotFoundError(error)) {
      throw new AppError(404, notFoundMessage, "FILE_NOT_FOUND");
    }
    throw new AppError(
      502,
      "Gagal mengambil berkas dari penyimpanan.",
      "STORAGE_READ_ERROR"
    );
  }
}

export async function getPrivateObject(key: string): Promise<{
  buffer: Buffer;
  contentType: string;
}> {
  return getBucketObject(
    getPrivateBucketName(),
    key,
    "Berkas surat tidak ditemukan di penyimpanan."
  );
}

export async function getPublicObject(key: string): Promise<{
  buffer: Buffer;
  contentType: string;
}> {
  return getBucketObject(
    getPublicBucketName(),
    key,
    "Berkas media tidak ditemukan di penyimpanan."
  );
}

export async function deletePublicObject(key: string): Promise<void> {
  if (!key) {
    return;
  }
  const client = getMinioClient();
  try {
    await client.send(
      new DeleteObjectCommand({
        Bucket: getPublicBucketName(),
        Key: key,
      })
    );
  } catch (error) {
    if (!isS3NotFoundError(error)) {
      console.error("[MinIO] Gagal menghapus objek publik:", error);
    }
  }
}
