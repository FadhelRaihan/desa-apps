/*
  Warnings:

  - A unique constraint covering the columns `[no_kk_hash]` on the table `KartuKeluarga` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[nik_hash]` on the table `User` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "KartuKeluarga" ADD COLUMN     "no_kk_hash" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "nik_hash" TEXT;

-- CreateTable
CREATE TABLE "SecurityAuditLog" (
    "id" TEXT NOT NULL,
    "actor_id" TEXT,
    "action" TEXT NOT NULL,
    "target_type" TEXT,
    "target_id" TEXT,
    "ip_address" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SecurityAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SecurityAuditLog_action_created_at_idx" ON "SecurityAuditLog"("action", "created_at");

-- CreateIndex
CREATE INDEX "SecurityAuditLog_actor_id_created_at_idx" ON "SecurityAuditLog"("actor_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "KartuKeluarga_no_kk_hash_key" ON "KartuKeluarga"("no_kk_hash");

-- CreateIndex
CREATE UNIQUE INDEX "User_nik_hash_key" ON "User"("nik_hash");
