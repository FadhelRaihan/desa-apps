/**
 * Script satu kali (idempoten) untuk mengenkripsi data PII lama (no_kk, nik, no_hp)
 * yang masih tersimpan sebagai plaintext dan mengisi kolom blind index hash.
 *
 * Cara menjalankan manual setelah migrasi Prisma:
 *   npx -w apps/web tsx prisma/encrypt-existing-pii.ts
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import {
  computePiiHash,
  decryptPii,
  encryptPii,
  isEncryptedPii,
} from "../src/lib/pii";

const prisma = new PrismaClient();

async function main() {
  const kks = await prisma.kartuKeluarga.findMany({
    select: { id: true, no_kk: true, no_kk_hash: true },
  });

  let updatedKk = 0;
  for (const kk of kks) {
    const plainNoKk = decryptPii(kk.no_kk);
    if (!plainNoKk) continue;

    const nextNoKk = isEncryptedPii(kk.no_kk) ? kk.no_kk : encryptPii(plainNoKk);
    const nextHash = kk.no_kk_hash || computePiiHash(plainNoKk);

    if (nextNoKk !== kk.no_kk || nextHash !== kk.no_kk_hash) {
      await prisma.kartuKeluarga.update({
        where: { id: kk.id },
        data: { no_kk: nextNoKk, no_kk_hash: nextHash },
      });
      updatedKk += 1;
    }
  }

  const users = await prisma.user.findMany({
    select: { id: true, nik: true, nik_hash: true, no_hp: true },
  });

  let updatedUsers = 0;
  for (const user of users) {
    const data: { nik?: string; nik_hash?: string; no_hp?: string } = {};

    if (user.nik) {
      const plainNik = decryptPii(user.nik);
      if (plainNik) {
        if (!isEncryptedPii(user.nik)) {
          data.nik = encryptPii(plainNik);
        }
        if (!user.nik_hash) {
          data.nik_hash = computePiiHash(plainNik);
        }
      }
    }

    if (user.no_hp && !isEncryptedPii(user.no_hp)) {
      const plainPhone = decryptPii(user.no_hp);
      if (plainPhone) {
        data.no_hp = encryptPii(plainPhone);
      }
    }

    if (Object.keys(data).length > 0) {
      await prisma.user.update({
        where: { id: user.id },
        data,
      });
      updatedUsers += 1;
    }
  }

  console.log(
    `[Backfill PII] Selesai. KK terenkripsi: ${updatedKk}/${kks.length}, User terenkripsi: ${updatedUsers}/${users.length}`
  );
}

main()
  .catch((error) => {
    console.error("[Backfill PII] Gagal:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
