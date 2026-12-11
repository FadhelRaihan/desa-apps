import crypto from "node:crypto";
import type { JenisTransaksi, Prisma } from "@prisma/client";
import { AppError } from "@/lib/api-response";
import { formatRupiah, getNamaBulan } from "@/lib/format-keuangan";
import {
  deletePublicObject,
  toPublicMediaUrl,
  uploadPublicObject,
  validateUploadedDocument,
} from "@/lib/minio";
import { prisma } from "@/lib/prisma";
import type { SessionActor } from "@/lib/rbac";
import type { TransaksiKasInput } from "@/lib/validators/keuangan";
import { sendPushToAllActiveWarga } from "@/lib/web-push";

const TRANSAKSI_SELECT = {
  id: true,
  laporan_id: true,
  jenis: true,
  keterangan: true,
  nominal: true,
  tanggal: true,
  periode_bulan: true,
  periode_tahun: true,
  lampiran_url: true,
  created_by: true,
  created_at: true,
  creator: {
    select: {
      id: true,
      nama_lengkap: true,
    },
  },
} satisfies Prisma.TransaksiKasSelect;

type TransaksiRow = Prisma.TransaksiKasGetPayload<{
  select: typeof TRANSAKSI_SELECT;
}>;

export interface TransaksiKasDto {
  id: string;
  laporan_id: string | null;
  jenis: JenisTransaksi;
  keterangan: string;
  nominal: number;
  tanggal: string;
  periode_bulan: number;
  periode_tahun: number;
  lampiran_url: string | null;
  created_at: string;
  creator: {
    id: string;
    nama_lengkap: string;
  };
}

export interface LaporanKeuanganResponseDto {
  bulan: number;
  tahun: number;
  summary: {
    totalPemasukan: number;
    totalPengeluaran: number;
    saldoAkhir: number;
  };
  lampiran: {
    id: string;
    judul: string;
    file_url: string;
    created_at: string;
    uploader_name: string;
  } | null;
  transaksi: TransaksiKasDto[];
}

function serializeTransaksi(row: TransaksiRow): TransaksiKasDto {
  return {
    id: row.id,
    laporan_id: row.laporan_id,
    jenis: row.jenis,
    keterangan: row.keterangan,
    nominal: row.nominal,
    tanggal: row.tanggal.toISOString(),
    periode_bulan: row.periode_bulan,
    periode_tahun: row.periode_tahun,
    lampiran_url: toPublicMediaUrl(row.lampiran_url),
    created_at: row.created_at.toISOString(),
    creator: row.creator,
  };
}

function assertBendahara(actor: SessionActor) {
  if (actor.role !== "BENDAHARA") {
    throw new AppError(
      403,
      "Hanya Bendahara RW yang dapat mencatat atau mengubah kas RW.",
      "FORBIDDEN"
    );
  }
}

function parseDateOnlyUtc(dateStr: string): {
  date: Date;
  bulan: number;
  tahun: number;
} {
  const [yearStr, monthStr, dayStr] = dateStr.split("-");
  const tahun = Number(yearStr);
  const bulan = Number(monthStr);
  const day = Number(dayStr);

  const date = new Date(Date.UTC(tahun, bulan - 1, day));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== tahun ||
    date.getUTCMonth() + 1 !== bulan ||
    date.getUTCDate() !== day
  ) {
    throw new AppError(400, "Tanggal transaksi tidak valid.", "INVALID_DATE");
  }

  return { date, bulan, tahun };
}

export async function getLaporanKeuangan(
  bulan: number,
  tahun: number
): Promise<LaporanKeuanganResponseDto> {
  const [laporan, rows] = await Promise.all([
    prisma.laporanKeuangan.findUnique({
      where: {
        periode_bulan_periode_tahun: {
          periode_bulan: bulan,
          periode_tahun: tahun,
        },
      },
      select: {
        id: true,
        judul: true,
        file_url: true,
        created_at: true,
        uploader: {
          select: { nama_lengkap: true },
        },
      },
    }),
    prisma.transaksiKas.findMany({
      where: {
        periode_bulan: bulan,
        periode_tahun: tahun,
      },
      orderBy: [{ tanggal: "desc" }, { created_at: "desc" }],
      select: TRANSAKSI_SELECT,
    }),
  ]);

  let totalPemasukan = 0;
  let totalPengeluaran = 0;
  for (const row of rows) {
    if (row.jenis === "PEMASUKAN") {
      totalPemasukan += row.nominal;
    } else {
      totalPengeluaran += row.nominal;
    }
  }

  const lampiranPublicUrl = toPublicMediaUrl(laporan?.file_url);

  return {
    bulan,
    tahun,
    summary: {
      totalPemasukan,
      totalPengeluaran,
      saldoAkhir: totalPemasukan - totalPengeluaran,
    },
    lampiran:
      laporan && lampiranPublicUrl
        ? {
            id: laporan.id,
            judul: laporan.judul,
            file_url: lampiranPublicUrl,
            created_at: laporan.created_at.toISOString(),
            uploader_name: laporan.uploader.nama_lengkap,
          }
        : null,
    transaksi: rows.map(serializeTransaksi),
  };
}

async function uploadTransaksiLampiranFile(
  file: File,
  bulan: number,
  tahun: number
): Promise<string> {
  const validated = await validateUploadedDocument(file);
  const monthPad = String(bulan).padStart(2, "0");
  const objectKey = `keuangan/transaksi/${tahun}-${monthPad}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${validated.ext}`;

  await uploadPublicObject({
    key: objectKey,
    body: validated.buffer,
    contentType: validated.contentType,
  });

  return objectKey;
}

export async function createTransaksiKas(
  actor: SessionActor,
  input: TransaksiKasInput,
  file?: File | null
): Promise<TransaksiKasDto> {
  assertBendahara(actor);
  const { date, bulan, tahun } = parseDateOnlyUtc(input.tanggal);

  const existingLaporan = await prisma.laporanKeuangan.findUnique({
    where: {
      periode_bulan_periode_tahun: {
        periode_bulan: bulan,
        periode_tahun: tahun,
      },
    },
    select: { id: true },
  });

  let lampiranKey: string | null = null;
  if (file) {
    lampiranKey = await uploadTransaksiLampiranFile(file, bulan, tahun);
  }

  let created: TransaksiRow;
  try {
    created = await prisma.transaksiKas.create({
      data: {
        laporan_id: existingLaporan?.id ?? null,
        jenis: input.jenis,
        keterangan: input.keterangan,
        nominal: input.nominal,
        tanggal: date,
        periode_bulan: bulan,
        periode_tahun: tahun,
        lampiran_url: lampiranKey,
        created_by: actor.id,
      },
      select: TRANSAKSI_SELECT,
    });
  } catch (error) {
    if (lampiranKey) {
      await deletePublicObject(lampiranKey);
    }
    throw error;
  }

  const jenisLabel =
    created.jenis === "PEMASUKAN" ? "Pemasukan Kas RW" : "Pengeluaran Kas RW";
  void sendPushToAllActiveWarga({
    title: jenisLabel,
    body: `${created.keterangan} · ${formatRupiah(created.nominal)} (${getNamaBulan(created.periode_bulan)} ${created.periode_tahun})`,
    url: "/keuangan",
    tag: `keuangan-transaksi-${created.id}`,
  }).catch((err) => {
    console.error("[WebPush] Gagal mengirim notif transaksi kas:", err);
  });

  return serializeTransaksi(created);
}

export async function updateTransaksiKas(
  id: string,
  actor: SessionActor,
  input: TransaksiKasInput,
  options?: {
    file?: File | null;
    removeLampiran?: boolean;
  }
): Promise<TransaksiKasDto> {
  assertBendahara(actor);

  const existing = await prisma.transaksiKas.findUnique({
    where: { id },
    select: { id: true, lampiran_url: true },
  });
  if (!existing) {
    throw new AppError(404, "Transaksi kas tidak ditemukan.", "NOT_FOUND");
  }

  const { date, bulan, tahun } = parseDateOnlyUtc(input.tanggal);
  const existingLaporan = await prisma.laporanKeuangan.findUnique({
    where: {
      periode_bulan_periode_tahun: {
        periode_bulan: bulan,
        periode_tahun: tahun,
      },
    },
    select: { id: true },
  });

  let nextLampiranKey = existing.lampiran_url;
  let uploadedKey: string | null = null;

  if (options?.file) {
    uploadedKey = await uploadTransaksiLampiranFile(options.file, bulan, tahun);
    nextLampiranKey = uploadedKey;
  } else if (options?.removeLampiran) {
    nextLampiranKey = null;
  }

  let updated: TransaksiRow;
  try {
    updated = await prisma.transaksiKas.update({
      where: { id: existing.id },
      data: {
        laporan_id: existingLaporan?.id ?? null,
        jenis: input.jenis,
        keterangan: input.keterangan,
        nominal: input.nominal,
        tanggal: date,
        periode_bulan: bulan,
        periode_tahun: tahun,
        lampiran_url: nextLampiranKey,
      },
      select: TRANSAKSI_SELECT,
    });
  } catch (error) {
    if (uploadedKey) {
      await deletePublicObject(uploadedKey);
    }
    throw error;
  }

  if (
    existing.lampiran_url &&
    existing.lampiran_url !== nextLampiranKey
  ) {
    await deletePublicObject(existing.lampiran_url);
  }

  return serializeTransaksi(updated);
}

export async function deleteTransaksiKas(
  id: string,
  actor: SessionActor
): Promise<{ deleted: true }> {
  assertBendahara(actor);

  const existing = await prisma.transaksiKas.findUnique({
    where: { id },
    select: { id: true, lampiran_url: true },
  });
  if (!existing) {
    throw new AppError(404, "Transaksi kas tidak ditemukan.", "NOT_FOUND");
  }

  await prisma.transaksiKas.delete({ where: { id: existing.id } });

  if (existing.lampiran_url) {
    await deletePublicObject(existing.lampiran_url);
  }

  return { deleted: true };
}

export async function uploadLampiranKeuangan(
  actor: SessionActor,
  params: {
    bulan: number;
    tahun: number;
    judul?: string;
    file: File;
  }
) {
  assertBendahara(actor);

  const validated = await validateUploadedDocument(params.file);
  const monthPad = String(params.bulan).padStart(2, "0");
  const objectKey = `keuangan/${params.tahun}-${monthPad}/${Date.now()}.${validated.ext}`;

  const existing = await prisma.laporanKeuangan.findUnique({
    where: {
      periode_bulan_periode_tahun: {
        periode_bulan: params.bulan,
        periode_tahun: params.tahun,
      },
    },
    select: { id: true, file_url: true },
  });

  await uploadPublicObject({
    key: objectKey,
    body: validated.buffer,
    contentType: validated.contentType,
  });

  const judul =
    params.judul?.trim() ||
    `Laporan Keuangan ${getNamaBulan(params.bulan)} ${params.tahun}`;

  const saved = await prisma.$transaction(async (tx) => {
    const laporan = await tx.laporanKeuangan.upsert({
      where: {
        periode_bulan_periode_tahun: {
          periode_bulan: params.bulan,
          periode_tahun: params.tahun,
        },
      },
      create: {
        judul,
        periode_bulan: params.bulan,
        periode_tahun: params.tahun,
        file_url: objectKey,
        uploaded_by: actor.id,
      },
      update: {
        judul,
        file_url: objectKey,
        uploaded_by: actor.id,
      },
      select: {
        id: true,
        judul: true,
        file_url: true,
        created_at: true,
        uploader: { select: { nama_lengkap: true } },
      },
    });

    await tx.transaksiKas.updateMany({
      where: {
        periode_bulan: params.bulan,
        periode_tahun: params.tahun,
        laporan_id: null,
      },
      data: {
        laporan_id: laporan.id,
      },
    });

    return laporan;
  });

  if (existing?.file_url && existing.file_url !== objectKey) {
    await deletePublicObject(existing.file_url);
  }

  void sendPushToAllActiveWarga({
    title: "Lampiran Keuangan RW Diperbarui",
    body: `${saved.judul} (${getNamaBulan(params.bulan)} ${params.tahun}) telah diunggah.`,
    url: "/keuangan",
    tag: `keuangan-lampiran-${params.tahun}-${params.bulan}`,
  }).catch((err) => {
    console.error("[WebPush] Gagal mengirim notif lampiran keuangan:", err);
  });

  return {
    id: saved.id,
    judul: saved.judul,
    file_url: toPublicMediaUrl(saved.file_url),
    created_at: saved.created_at.toISOString(),
    uploader_name: saved.uploader.nama_lengkap,
  };
}
