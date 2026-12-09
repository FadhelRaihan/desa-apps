-- CreateEnum
CREATE TYPE "KKStatus" AS ENUM ('PENDING_RT', 'APPROVED_RT', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('RW', 'RT', 'BENDAHARA', 'SEKRETARIS', 'WARGA');

-- CreateEnum
CREATE TYPE "HubunganKK" AS ENUM ('KEPALA_KELUARGA', 'ANGGOTA');

-- CreateEnum
CREATE TYPE "ApproverRole" AS ENUM ('RT', 'RW');

-- CreateEnum
CREATE TYPE "StatusUbahSandi" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "SuratStatus" AS ENUM ('PENDING_RT', 'APPROVED_RT', 'APPROVED_RW', 'COMPLETED', 'REJECTED');

-- CreateEnum
CREATE TYPE "JenisTransaksi" AS ENUM ('PEMASUKAN', 'PENGELUARAN');

-- CreateEnum
CREATE TYPE "SireneStatus" AS ENUM ('ACTIVE', 'DEACTIVATED');

-- CreateEnum
CREATE TYPE "PengaduanTarget" AS ENUM ('RT', 'RW');

-- CreateEnum
CREATE TYPE "PengaduanStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'DISMISSED');

-- CreateTable
CREATE TABLE "RT" (
    "id" TEXT NOT NULL,
    "nomor_rt" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RT_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KartuKeluarga" (
    "id" TEXT NOT NULL,
    "no_kk" TEXT NOT NULL,
    "rt_id" TEXT NOT NULL,
    "alamat_lengkap" TEXT NOT NULL,
    "status" "KKStatus" NOT NULL DEFAULT 'PENDING_RT',
    "rejected_reason" TEXT,
    "rt_approved_by" TEXT,
    "rt_approved_at" TIMESTAMP(3),
    "rw_approved_by" TEXT,
    "rw_approved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KartuKeluarga_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "kk_id" TEXT NOT NULL,
    "rt_id" TEXT NOT NULL,
    "nama_lengkap" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "hubungan_kk" "HubunganKK" NOT NULL DEFAULT 'ANGGOTA',
    "no_hp" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PermintaanUbahSandi" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "new_password_hash" TEXT NOT NULL,
    "approver_role" "ApproverRole" NOT NULL,
    "status" "StatusUbahSandi" NOT NULL DEFAULT 'PENDING',
    "approved_by" TEXT,
    "rejected_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),

    CONSTRAINT "PermintaanUbahSandi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JenisSurat" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "deskripsi" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "JenisSurat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PengajuanSurat" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "jenis_surat_id" TEXT NOT NULL,
    "keperluan" TEXT NOT NULL,
    "status" "SuratStatus" NOT NULL DEFAULT 'PENDING_RT',
    "rejected_reason" TEXT,
    "rt_approved_by" TEXT,
    "rt_approved_at" TIMESTAMP(3),
    "rw_approved_by" TEXT,
    "rw_approved_at" TIMESTAMP(3),
    "file_surat_url" TEXT,
    "sekretaris_uploaded_by" TEXT,
    "sekretaris_uploaded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PengajuanSurat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Berita" (
    "id" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "konten" TEXT NOT NULL,
    "thumbnail_url" TEXT,
    "author_id" TEXT NOT NULL,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Berita_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaporanKeuangan" (
    "id" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "periode_bulan" INTEGER NOT NULL,
    "periode_tahun" INTEGER NOT NULL,
    "file_url" TEXT,
    "uploaded_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LaporanKeuangan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransaksiKas" (
    "id" TEXT NOT NULL,
    "laporan_id" TEXT,
    "jenis" "JenisTransaksi" NOT NULL,
    "keterangan" TEXT NOT NULL,
    "nominal" INTEGER NOT NULL,
    "tanggal" TIMESTAMP(3) NOT NULL,
    "periode_bulan" INTEGER NOT NULL,
    "periode_tahun" INTEGER NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TransaksiKas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SireneDevice" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "kk_id" TEXT NOT NULL,
    "rt_id" TEXT NOT NULL,
    "device_name" TEXT NOT NULL,
    "mqtt_client_id" TEXT NOT NULL,
    "is_online" BOOLEAN NOT NULL DEFAULT false,
    "last_seen_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SireneDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SireneLog" (
    "id" TEXT NOT NULL,
    "triggered_by_user_id" TEXT NOT NULL,
    "rt_id" TEXT NOT NULL,
    "status" "SireneStatus" NOT NULL DEFAULT 'ACTIVE',
    "triggered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deactivated_at" TIMESTAMP(3),
    "deactivated_by_user_id" TEXT,

    CONSTRAINT "SireneLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pengaduan" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "target" "PengaduanTarget" NOT NULL,
    "rt_id" TEXT,
    "judul" TEXT NOT NULL,
    "isi" TEXT NOT NULL,
    "is_anonymous" BOOLEAN NOT NULL DEFAULT false,
    "status" "PengaduanStatus" NOT NULL DEFAULT 'OPEN',
    "response_text" TEXT,
    "responded_by" TEXT,
    "responded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pengaduan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PengaduanAuditLog" (
    "id" TEXT NOT NULL,
    "pengaduan_id" TEXT NOT NULL,
    "accessed_by_user_id" TEXT NOT NULL,
    "reason" TEXT,
    "accessed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PengaduanAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RT_nomor_rt_key" ON "RT"("nomor_rt");

-- CreateIndex
CREATE UNIQUE INDEX "KartuKeluarga_no_kk_key" ON "KartuKeluarga"("no_kk");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "PermintaanUbahSandi_status_approver_role_idx" ON "PermintaanUbahSandi"("status", "approver_role");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");

-- CreateIndex
CREATE UNIQUE INDEX "JenisSurat_nama_key" ON "JenisSurat"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "LaporanKeuangan_periode_bulan_periode_tahun_key" ON "LaporanKeuangan"("periode_bulan", "periode_tahun");

-- CreateIndex
CREATE INDEX "TransaksiKas_periode_tahun_periode_bulan_idx" ON "TransaksiKas"("periode_tahun", "periode_bulan");

-- CreateIndex
CREATE UNIQUE INDEX "SireneDevice_mqtt_client_id_key" ON "SireneDevice"("mqtt_client_id");

-- CreateIndex
CREATE INDEX "SireneLog_rt_id_status_idx" ON "SireneLog"("rt_id", "status");

-- AddForeignKey
ALTER TABLE "KartuKeluarga" ADD CONSTRAINT "KartuKeluarga_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "RT"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KartuKeluarga" ADD CONSTRAINT "KartuKeluarga_rt_approved_by_fkey" FOREIGN KEY ("rt_approved_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KartuKeluarga" ADD CONSTRAINT "KartuKeluarga_rw_approved_by_fkey" FOREIGN KEY ("rw_approved_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_kk_id_fkey" FOREIGN KEY ("kk_id") REFERENCES "KartuKeluarga"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "RT"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermintaanUbahSandi" ADD CONSTRAINT "PermintaanUbahSandi_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermintaanUbahSandi" ADD CONSTRAINT "PermintaanUbahSandi_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengajuanSurat" ADD CONSTRAINT "PengajuanSurat_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengajuanSurat" ADD CONSTRAINT "PengajuanSurat_jenis_surat_id_fkey" FOREIGN KEY ("jenis_surat_id") REFERENCES "JenisSurat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengajuanSurat" ADD CONSTRAINT "PengajuanSurat_rt_approved_by_fkey" FOREIGN KEY ("rt_approved_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengajuanSurat" ADD CONSTRAINT "PengajuanSurat_rw_approved_by_fkey" FOREIGN KEY ("rw_approved_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengajuanSurat" ADD CONSTRAINT "PengajuanSurat_sekretaris_uploaded_by_fkey" FOREIGN KEY ("sekretaris_uploaded_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Berita" ADD CONSTRAINT "Berita_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaporanKeuangan" ADD CONSTRAINT "LaporanKeuangan_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransaksiKas" ADD CONSTRAINT "TransaksiKas_laporan_id_fkey" FOREIGN KEY ("laporan_id") REFERENCES "LaporanKeuangan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransaksiKas" ADD CONSTRAINT "TransaksiKas_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SireneDevice" ADD CONSTRAINT "SireneDevice_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SireneDevice" ADD CONSTRAINT "SireneDevice_kk_id_fkey" FOREIGN KEY ("kk_id") REFERENCES "KartuKeluarga"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SireneDevice" ADD CONSTRAINT "SireneDevice_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "RT"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SireneLog" ADD CONSTRAINT "SireneLog_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "RT"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SireneLog" ADD CONSTRAINT "SireneLog_triggered_by_user_id_fkey" FOREIGN KEY ("triggered_by_user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SireneLog" ADD CONSTRAINT "SireneLog_deactivated_by_user_id_fkey" FOREIGN KEY ("deactivated_by_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pengaduan" ADD CONSTRAINT "Pengaduan_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pengaduan" ADD CONSTRAINT "Pengaduan_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "RT"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pengaduan" ADD CONSTRAINT "Pengaduan_responded_by_fkey" FOREIGN KEY ("responded_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengaduanAuditLog" ADD CONSTRAINT "PengaduanAuditLog_pengaduan_id_fkey" FOREIGN KEY ("pengaduan_id") REFERENCES "Pengaduan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengaduanAuditLog" ADD CONSTRAINT "PengaduanAuditLog_accessed_by_user_id_fkey" FOREIGN KEY ("accessed_by_user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
