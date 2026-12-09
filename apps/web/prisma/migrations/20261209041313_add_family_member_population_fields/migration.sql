/*
  Warnings:

  - A unique constraint covering the columns `[nik]` on the table `User` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "JenisKelamin" AS ENUM ('LAKI_LAKI', 'PEREMPUAN');

-- CreateEnum
CREATE TYPE "StatusAnggota" AS ENUM ('PENDING_RT', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "jenis_kelamin" "JenisKelamin",
ADD COLUMN     "member_approved_at" TIMESTAMP(3),
ADD COLUMN     "member_approved_by" TEXT,
ADD COLUMN     "member_rejected_reason" TEXT,
ADD COLUMN     "nik" TEXT,
ADD COLUMN     "status_anggota" "StatusAnggota" NOT NULL DEFAULT 'APPROVED',
ADD COLUMN     "tanggal_lahir" TIMESTAMP(3),
ALTER COLUMN "email" DROP NOT NULL,
ALTER COLUMN "password_hash" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "User_nik_key" ON "User"("nik");

-- CreateIndex
CREATE INDEX "User_rt_id_status_anggota_idx" ON "User"("rt_id", "status_anggota");
