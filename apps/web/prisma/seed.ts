import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const rwEmail = process.env.SEED_RW_EMAIL;
  const rwPassword = process.env.SEED_RW_PASSWORD;

  if (!rwEmail || !rwPassword) {
    throw new Error(
      "SEED_RW_EMAIL and SEED_RW_PASSWORD must be set in environment variables before running seed."
    );
  }

  const rtNumbers = [1, 2, 3, 4];
  const createdRts = await Promise.all(
    rtNumbers.map((nomor) =>
      prisma.rT.upsert({
        where: { nomor_rt: nomor },
        update: {},
        create: { nomor_rt: nomor },
      })
    )
  );

  const defaultLetterTypes = [
    {
      nama: "Surat Keterangan Domisili",
      deskripsi: "Keperluan bank, sekolah, atau administrasi tempat tinggal.",
    },
    {
      nama: "Surat Keterangan Tidak Mampu",
      deskripsi: "Pengajuan keringanan biaya pendidikan atau kesehatan.",
    },
    {
      nama: "Surat Pengantar KTP",
      deskripsi: "Pengantar pembuatan atau perpanjangan e-KTP di kelurahan.",
    },
    {
      nama: "Surat Keterangan Usaha",
      deskripsi: "Keterangan kepemilikan usaha warga di lingkungan RW.",
    },
  ];

  await Promise.all(
    defaultLetterTypes.map((jenis) =>
      prisma.jenisSurat.upsert({
        where: { nama: jenis.nama },
        update: { deskripsi: jenis.deskripsi },
        create: jenis,
      })
    )
  );

  const defaultRt = createdRts[0];
  const initialKk = await prisma.kartuKeluarga.upsert({
    where: { no_kk: "0000000000000001" },
    update: {},
    create: {
      no_kk: "0000000000000001",
      rt_id: defaultRt.id,
      alamat_lengkap: "Balai RW",
      status: "APPROVED",
      rw_approved_at: new Date(),
    },
  });

  const passwordHash = await bcrypt.hash(rwPassword, 12);

  await prisma.user.upsert({
    where: { email: rwEmail },
    update: {},
    create: {
      kk_id: initialKk.id,
      rt_id: defaultRt.id,
      nama_lengkap: "Ketua RW",
      nik: "0000000000000001",
      jenis_kelamin: "LAKI_LAKI",
      tanggal_lahir: new Date("1980-01-01"),
      email: rwEmail,
      password_hash: passwordHash,
      role: "RW",
      hubungan_kk: "KEPALA_KELUARGA",
      status_anggota: "APPROVED",
      is_active: true,
    },
  });

  console.log("Seed completed: RT 01-04, default JenisSurat, and initial RW account ready.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
