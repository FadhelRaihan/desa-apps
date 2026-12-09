-- CreateEnum
CREATE TYPE "JenisPerubahanData" AS ENUM ('EDIT_PRIBADI', 'EDIT_KK', 'EDIT_ANGGOTA', 'HAPUS_ANGGOTA');

-- CreateEnum
CREATE TYPE "StatusPerubahanData" AS ENUM ('PENDING_RT', 'APPROVED', 'REJECTED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "StatusAnggota" ADD VALUE 'MENINGGAL';
ALTER TYPE "StatusAnggota" ADD VALUE 'PINDAH';

-- CreateTable
CREATE TABLE "PermintaanPerubahanData" (
    "id" TEXT NOT NULL,
    "jenis" "JenisPerubahanData" NOT NULL,
    "kk_id" TEXT NOT NULL,
    "rt_id" TEXT NOT NULL,
    "requested_by" TEXT NOT NULL,
    "target_user_id" TEXT,
    "payload" JSONB NOT NULL,
    "status" "StatusPerubahanData" NOT NULL DEFAULT 'PENDING_RT',
    "approved_by" TEXT,
    "rejected_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),

    CONSTRAINT "PermintaanPerubahanData_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PermintaanPerubahanData_rt_id_status_idx" ON "PermintaanPerubahanData"("rt_id", "status");

-- CreateIndex
CREATE INDEX "PermintaanPerubahanData_kk_id_status_idx" ON "PermintaanPerubahanData"("kk_id", "status");

-- AddForeignKey
ALTER TABLE "PermintaanPerubahanData" ADD CONSTRAINT "PermintaanPerubahanData_kk_id_fkey" FOREIGN KEY ("kk_id") REFERENCES "KartuKeluarga"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermintaanPerubahanData" ADD CONSTRAINT "PermintaanPerubahanData_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "RT"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermintaanPerubahanData" ADD CONSTRAINT "PermintaanPerubahanData_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermintaanPerubahanData" ADD CONSTRAINT "PermintaanPerubahanData_target_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermintaanPerubahanData" ADD CONSTRAINT "PermintaanPerubahanData_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
