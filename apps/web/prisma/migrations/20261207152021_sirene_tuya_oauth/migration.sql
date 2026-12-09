/*
  Warnings:

  - You are about to drop the column `mqtt_client_id` on the `SireneDevice` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[tuya_device_id]` on the table `SireneDevice` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `tuya_access_token` to the `SireneDevice` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tuya_device_id` to the `SireneDevice` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tuya_refresh_token` to the `SireneDevice` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tuya_token_expires_at` to the `SireneDevice` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "SireneDevice_mqtt_client_id_key";

-- AlterTable
ALTER TABLE "SireneDevice" DROP COLUMN "mqtt_client_id",
ADD COLUMN     "tuya_access_token" TEXT NOT NULL,
ADD COLUMN     "tuya_device_id" TEXT NOT NULL,
ADD COLUMN     "tuya_refresh_token" TEXT NOT NULL,
ADD COLUMN     "tuya_token_expires_at" TIMESTAMP(3) NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "SireneDevice_tuya_device_id_key" ON "SireneDevice"("tuya_device_id");
