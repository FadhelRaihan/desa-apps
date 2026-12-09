# PRD — Aplikasi Warga RW

Dec 6, 2026 · @fadhel

## 1. Overview & Tujuan

Aplikasi Warga RW (diperkenalkan pada halaman web publik dengan nama umum **Desa Apps**) adalah platform berbasis PWA (Progressive Web App) untuk mendigitalisasi administrasi dan komunikasi warga dalam satu lingkungan RW. Aplikasi ini bersifat single-tenant — satu instance untuk satu RW.

**Tujuan utama:**

- Memangkas proses pengajuan surat administrasi yang sebelumnya manual dan tatap muka menjadi alur digital dengan approval chain yang terstruktur.
- Menyediakan kanal komunikasi resmi (berita & pengaduan) antara pengurus RW/RT dan warga.
- Mengintegrasikan perangkat sirine IoT per rumah ke dalam satu platform terpadu dengan notifikasi real-time se-RT.
- Memberikan transparansi keuangan RW kepada seluruh warga melalui laporan yang dapat diakses publik dalam lingkup RW.

**Versi target:** MVP — fitur inti siap produksi, tanpa auto-generate PDF dan tanpa native mobile app.

## 2. Scope & Batasan

**Dalam scope (MVP):**

- Satu jalur Registrasi KK + anggota keluarga untuk semua warga dengan approval bertingkat (Warga daftar → RT approve → RW approve)
- Penetapan & pencabutan jabatan pengurus (`RT`, `SEKRETARIS`, `BENDAHARA`) oleh Ketua RW melalui menu **Kelola Pengurus** tanpa menghapus akun atau KK warga
- Login per user, semua usia, terikat satu KK (akses akun hanya di dalam aplikasi terpasang)
- Manajemen role: RW, RT, Bendahara RW, Sekretaris RW, Warga
- Pengajuan surat administrasi (Domisili, Tidak Mampu, Pengantar KTP, dll.) — Sekretaris upload file manual
- Semua jenis surat wajib melewati approval RT lalu RW sebelum Sekretaris upload
- Berita warga (CRUD oleh RW, RT, Sekretaris)
- Laporan keuangan RW — Bendahara mencatat transaksi pemasukan/pengeluaran (plus lampiran PDF resmi opsional); warga langsung melihat ringkasan saldo dan rincian transaksi di layar tanpa wajib mengunduh PDF
- Sirine IoT per rumah — trigger se-RT, push notif + alarm audio se-RT, log setiap aktivasi
- Pengaduan warga ke RT atau RW — identitas bisa disamarkan (semi-anonim: identitas tersimpan di DB, tidak ditampilkan ke penerima)
- Web Landing Page responsif (**Desa Apps** — versi Desktop & Mobile) khusus berisi informasi aplikasi, panduan pemasangan, dan tombol unduh/pasang (tanpa tombol Masuk/Login sebelum terpasang)
- Perubahan kata sandi berbasis approval berjenjang tanpa OTP: Warga disetujui Ketua RT; RT, Bendahara RW, dan Sekretaris RW disetujui Ketua RW; Ketua RW diubah langsung oleh Admin

**Di luar scope MVP (Fase 2):**

- Auto-generate PDF surat dari template
- Native mobile app (Android/iOS via Expo)
- Multi-tenant (banyak RW dalam satu platform)
- Notifikasi umum (berita, status surat, pengaduan) via WhatsApp atau email
- Dashboard statistik kependudukan
- Voting / polling warga

**Batasan teknis yang perlu dikomunikasikan ke klien:**

- Fitur alarm audio saat sirine aktif: bekerja penuh di Android. Di iOS PWA, alarm hanya berbunyi jika aplikasi sedang terbuka di foreground; notifikasi visual tetap dikirim saat app tertutup. Ini adalah limitasi browser iOS, bukan bug aplikasi.
- Perangkat sirine fisik menggunakan **Sirine Motor MS-290 + Smart Breaker WiFi (10A)** berbasis ekosistem **Tuya Cloud** (Tuya Smart Life / BIOTA Smart Home), dikontrol melalui **Tuya OpenAPI (REST)** dan ditautkan via **OAuth 2.0 Tuya Smart Life** (mendukung login Google/Gmail). Pengguna **BIOTA Smart Home** melakukan migrasi satu kali dengan memindahkan pairing Smart Breaker ke aplikasi **Tuya Smart Life**.

## 3. Roles & Permission Matrix

Lima role dalam sistem. RT hanya memiliki kewenangan atas data RT-nya sendiri.

| Fitur | WARGA | RT | RW | SEKRETARIS | BENDAHARA |
| --- | :-: | :-: | :-: | :-: | :-: |
| Lihat data KK sendiri | ✓ | ✓ | ✓ | ✓ | ✓ |
| Approve registrasi KK | — | ✓ (RT-nya) | ✓ | — | — |
| Ajukan surat | ✓ | ✓ | ✓ | ✓ | ✓ |
| Approve surat — level RT | — | ✓ (RT-nya) | ✓ | — | — |
| Approve surat — level RW | — | — | ✓ | — | — |
| Upload surat selesai | — | — | — | ✓ | — |
| Download surat milik sendiri | ✓ | ✓ | ✓ | ✓ | ✓ |
| CRUD berita | — | ✓ | ✓ | ✓ | — |
| Lihat laporan keuangan (ringkasan & rincian) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Catat transaksi kas & lampiran PDF (opsional) | — | — | — | — | ✓ |
| Trigger sirine | ✓ | ✓ | ✓ | ✓ | ✓ |
| Lihat riwayat sirine | RT-nya | RT-nya | Semua | Semua | Semua |
| Kirim pengaduan | ✓ | ✓ | ✓ | ✓ | ✓ |
| Respons pengaduan → RT | — | ✓ (RT-nya) | ✓ | — | — |
| Respons pengaduan → RW | — | — | ✓ | — | — |
| Pairing device sirine | ✓ | ✓ | ✓ | ✓ | ✓ |
| Kelola jabatan pengurus (RT/Sekretaris/Bendahara) | — | — | ✓ | — | — |
| Approve ubah kata sandi — warga | — | ✓ (RT-nya) | ✓ | — | — |
| Approve ubah kata sandi — pengurus (RT/Bendahara/Sekretaris) | — | — | ✓ | — | — |

> **Catatan kewenangan RW & Admin:** Ketua RW memiliki hak *fallback/escalation* untuk menyetujui atau menolak registrasi KK, pengajuan surat, maupun permintaan ubah kata sandi warga pada level RT apabila pengurus RT terkait sedang berhalangan (termasuk saat *bootstrap* awal sebelum akun RT ditetapkan). Perubahan kata sandi untuk akun **Ketua RW** sendiri dilakukan langsung oleh **Admin** sistem di luar 5 role aplikasi.

## 4. User Stories

**Registrasi, Penetapan Jabatan & Auth**

- Sebagai warga (termasuk calon pengurus RT/RW), saya ingin mendaftarkan KK saya beserta anggota keluarga melalui satu alur pendaftaran yang sederhana agar tercatat sebagai penduduk RW.
- Sebagai warga, saya ingin membuat akun pribadi yang terikat ke KK saya agar dapat login setelah memasang aplikasi.
- Sebagai RT, saya ingin menerima notifikasi dan menyetujui/menolak pengajuan registrasi KK di RT saya.
- Sebagai RW, saya ingin melakukan persetujuan akhir registrasi KK, menetapkan/mencabut jabatan pengurus (`RT`, `SEKRETARIS`, `BENDAHARA`) dari warga terdaftar lewat menu Kelola Pengurus, serta menyetujui permintaan ubah kata sandi pengurus.
- Sebagai warga atau pengurus yang lupa kata sandi, saya ingin mengajukan kata sandi baru untuk disetujui oleh Ketua RT (bagi warga) atau Ketua RW (bagi pengurus) tanpa perlu kode OTP.

**Pengajuan Surat**

- Sebagai warga, saya ingin mengajukan surat administrasi (misalnya Surat Keterangan Domisili) secara online tanpa harus datang ke kantor RW.
- Sebagai warga, saya ingin memantau status pengajuan surat saya secara real-time.
- Sebagai RT, saya ingin melihat daftar pengajuan surat dari warga RT saya dan menyetujui atau menolaknya.
- Sebagai RW, saya ingin menyetujui pengajuan surat yang sudah disetujui RT.
- Sebagai Sekretaris, saya ingin mengupload file surat yang sudah ditandatangani agar dapat diunduh oleh warga pengaju.

**Berita**

- Sebagai RW/RT/Sekretaris, saya ingin membuat dan menerbitkan berita atau pengumuman untuk seluruh warga.
- Sebagai warga, saya ingin membaca berita dan pengumuman terbaru dari pengurus RW.

**Laporan Keuangan**

- Sebagai Bendahara, saya ingin mencatat pos pemasukan/pengeluaran kas RW serta melampirkan dokumen PDF resmi (opsional) agar laporan selalu mutakhir.
- Sebagai warga, saya ingin langsung melihat ringkasan saldo akhir, pemasukan, pengeluaran, dan daftar rincian transaksi RW per bulan di dalam aplikasi tanpa harus mengunduh file PDF terlebih dahulu.

**Sirine Gawat Darurat**

- Sebagai warga, saya ingin menambahkan (pairing) perangkat sirine rumah saya ke akun saya.
- Sebagai warga, saya ingin dapat menyalakan sirine darurat (dengan mekanisme tahan tombol) agar seluruh warga se-RT saya mendapat notifikasi dan sirine fisik berbunyi.
- Sebagai warga, saya ingin dapat mematikan sirine yang sedang aktif di RT saya.
- Sebagai warga, saya ingin menerima notifikasi push dan alarm audio di HP saya ketika ada sirine yang diaktifkan di RT saya.
- Sebagai RW/Sekretaris, saya ingin melihat riwayat aktivasi sirine dari semua RT.

**Pengaduan**

- Sebagai warga, saya ingin mengirimkan pengaduan kepada RT atau RW, dengan opsi menyembunyikan identitas saya dari penerima.
- Sebagai RT, saya ingin melihat dan merespons pengaduan yang ditujukan ke RT saya.
- Sebagai RW, saya ingin melihat dan merespons semua pengaduan yang masuk.

## 5. Functional Requirements

### FR-01 Registrasi & Manajemen KK

- Seluruh pengguna (baik warga biasa maupun calon pengurus RT/RW) mendaftar melalui **satu jalur Pendaftaran KK** — tidak ada form registrasi terpisah berdasarkan jabatan.
- Warga mengisi form pendaftaran KK: No. KK, alamat lengkap, RT, dan minimal satu anggota keluarga sebagai pendaftar utama.
- Setiap anggota keluarga wajib mengisi data kependudukan: nama lengkap, **NIK (16 angka, unik)**, **jenis kelamin** (`LAKI_LAKI` / `PEREMPUAN`), **tanggal lahir**, nomor HP/WhatsApp (`no_hp`, opsional), dan hubungan ke KK (`KEPALA_KELUARGA` / `ANGGOTA`).
- **Akun Login vs Data Penduduk:** Anggota pertama (pendaftar utama) wajib membuat akun login (`email` unik + `password`). Anggota keluarga ke-2 dst. (maupun anggota tambahan di menu **Anggota Keluarga**) dapat memilih **membuat akun login** atau **hanya dicatat sebagai data penduduk di KK** (`email` & `password_hash` kosong). Kepala Keluarga (baik warga biasa maupun pengurus hingga Ketua RW) dapat menambah anggota keluarga baru dari dalam aplikasi maupun membuatkan akun login di kemudian hari bagi anggota berstatus `APPROVED` yang belum memiliki akun.
- Anggota baru yang ditambahkan ke KK yang sudah aktif dimulai dengan status `PENDING_RT` dan **memerlukan persetujuan Ketua RT** (dengan *fallback* Ketua RW) sebelum tercatat aktif atau dapat login.
- **Perubahan Data & Penghapusan Anggota (Approval RT):**
  - Setiap user berakun dapat mengajukan ubah data pribadi (`EDIT_PRIBADI`).
  - Kepala Keluarga dapat mengajukan ubah data KK (`EDIT_KK`), ubah data anggota (`EDIT_ANGGOTA`), dan penghapusan anggota dari KK (`HAPUS_ANGGOTA`, alasan `MENINGGAL` atau `PINDAH`).
  - Seluruh pengajuan perubahan dicatat pada `PermintaanPerubahanData` (`PENDING_RT`) dan menunggu persetujuan Ketua RT (fallback Ketua RW). Untuk penghapusan anggota, data diarsipkan secara *soft-archive* (`status_anggota` berubah ke `MENINGGAL`/`PINDAH`, akun dinonaktifkan, dan sesi Redis dicabut) agar rekam audit surat/sirine/pengaduan tetap utuh.
- Tidak ada batasan usia untuk pembuatan akun.
- Status KK mengikuti state machine: `PENDING_RT` → `APPROVED_RT` → `APPROVED` (atau `REJECTED` di titik mana pun dengan alasan penolakan wajib diisi). KK harus disetujui RT lalu RW sebelum akun anggotanya aktif (`is_active = true`).
- RT menerima notifikasi saat ada registrasi KK baru di RT-nya.
- RW menerima notifikasi saat ada KK yang sudah disetujui RT (dan dapat melakukan approval level RT sebagai *fallback* jika RT berhalangan atau pada tahap *bootstrap* awal).
- Jika KK ditolak, seluruh akun anggotanya tidak dapat login dan dapat melihat alasan penolakan.
- **Penetapan Jabatan Pengurus (Kelola Pengurus):** Ketua RW menetapkan jabatan `RT`, `SEKRETARIS`, atau `BENDAHARA` kepada warga yang akun KK-nya sudah berstatus `APPROVED` melalui menu *Kelola Pengurus*. Saat pergantian masa jabatan, Ketua RW mencabut jabatan pengurus lama (peran akun otomatis kembali ke `WARGA` tanpa menghapus data KK) dan menetapkan pengurus baru. Akun Ketua RW dibuat dan dikelola oleh Admin.

### FR-02 Autentikasi & Perubahan Kata Sandi

- Akses Masuk dan Daftar KK hanya tersedia di dalam aplikasi PWA yang sudah terpasang di perangkat pengguna (tidak tersedia di Web Landing Page publik).
- Login menggunakan email + password.
- Session-based auth (Auth.js v5) dengan durasi sesi **30 hari** untuk kenyamanan pengguna lansia.
- Logout membatalkan sesi di server (*server-side session revocation* via Redis/DB sehingga token lama tidak bisa dipakai ulang).
- Halaman yang membutuhkan auth redirect ke halaman login.
- Halaman yang membutuhkan role tertentu menampilkan halaman 403 jika role tidak sesuai.
- **Perubahan Kata Sandi Berbasis Approval (Tanpa OTP):**
  - User memasukkan email terdaftar dan kata sandi baru (beserta konfirmasi kata sandi baru) pada form *Ajukan Ubah Kata Sandi*. Kata sandi baru di-hash dengan bcrypt dan disimpan sebagai permintaan berstatus `PENDING`.
  - **Warga biasa (`WARGA`):** permintaan masuk ke daftar persetujuan **Ketua RT** wilayahnya (dengan *fallback* Ketua RW jika RT berhalangan).
  - **Pengurus (`RT`, `BENDAHARA`, `SEKRETARIS`):** permintaan masuk ke daftar persetujuan **Ketua RW**.
  - **Ketua RW (`RW`):** perubahan kata sandi dilakukan langsung oleh **Admin** sistem.
  - Setelah permintaan disetujui oleh pihak berwenang, `password_hash` user diperbarui dan seluruh sesi aktif milik user tersebut dibatalkan di Redis. Jika ditolak, kata sandi lama tetap berlaku.

### FR-03 Pengajuan Surat Administrasi

- Warga memilih jenis surat dari daftar yang tersedia, mengisi keperluan/keterangan, lalu submit.
- Status surat mengikuti state machine berikut: `PENDING_RT` → `APPROVED_RT` → `APPROVED_RW` → `COMPLETED` (atau `REJECTED` di titik mana pun).
- RT dapat approve atau reject surat warga RT-nya. Jika reject, wajib mengisi alasan.
- RW dapat approve atau reject surat yang sudah berstatus `APPROVED_RT`.
- Sekretaris melihat daftar surat berstatus `APPROVED_RW`, lalu mengupload file surat (PDF/image) yang sudah selesai.
- Setelah Sekretaris upload, status berubah ke `COMPLETED` dan warga pengaju mendapat notifikasi untuk mengunduh suratnya.
- Warga hanya bisa mengunduh surat miliknya sendiri.
- Riwayat pengajuan surat warga tersimpan dan bisa dilihat kembali.

### FR-04 Berita Warga

- Role yang dapat membuat berita: RW, RT, Sekretaris.
- Berita memiliki status draft dan published. Hanya yang published yang tampil ke warga.
- Berita dapat menyertakan thumbnail gambar.
- Semua warga dapat membaca berita yang sudah published.
- Penulis atau RW dapat menghapus/mengedit berita.

### FR-05 Laporan Keuangan

- Bendahara mencatat transaksi kas RW (`PEMASUKAN` atau `PENGELUARAN`) dengan keterangan pos/kegiatan, nominal, dan tanggal transaksi (mengacu pada periode bulan + tahun).
- Bendahara juga dapat melampirkan file PDF laporan bulanan resmi secara **opsional** per periode (satu periode maksimal satu lampiran PDF; unggahan baru menimpa yang lama).
- Warga langsung melihat di dalam layar: pemilih periode bulan/tahun, kartu ringkasan **Saldo Akhir**, **Total Pemasukan**, dan **Total Pengeluaran**, filter tab (`Semua` | `Masuk` | `Keluar`), serta daftar rincian pos transaksi yang mudah dibaca tanpa harus mengunduh PDF.
- Jika Bendahara menyertakan lampiran PDF pada periode tersebut, warga dapat mengetuk tombol opsional *"Lihat Lampiran Resmi (PDF)"*.

### FR-06 Sirine Gawat Darurat

**Device Pairing (Model B — OAuth Per Warga via Tuya Smart Life):**

- Warga membuka halaman Pengaturan > Perangkat Sirine > Hubungkan Tuya Smart Life.
- Sistem membuat `state` acak anti-CSRF yang disimpan di **Redis** dengan TTL 600 detik (10 menit) dan bersifat *single-use*, lalu mengarahkan warga ke halaman otorisasi OAuth **Tuya Smart Life** (`auth.tuya.com`, mendukung login Google/Gmail).
- Setelah warga memberi izin, Tuya mengarahkan ke callback `GET /api/devices/tuya/callback`. Backend memvalidasi dan langsung menghapus `state` di Redis, menukar *authorization code* menjadi `tuya_access_token` (berlaku 2 jam) dan `tuya_refresh_token` (berlaku 30 hari), lalu mengenkripsi kedua token tersebut menggunakan **AES-256-GCM** sebelum disimpan.
- Warga memilih perangkat Smart Breaker (`tuya_device_id`) dari akun Tuya miliknya untuk didaftarkan ke `SireneDevice` (`user_id`, `kk_id`, `rt_id`, `device_name`).
- **Migrasi satu kali pengguna BIOTA Smart Home:** Karena akun BIOTA berada di namespace OEM terpisah yang tidak kompatibel dengan OAuth standar Tuya, pengguna BIOTA melakukan reset Smart Breaker satu kali lalu melakukan *re-pairing* ke aplikasi **Tuya Smart Life** sebelum menautkannya ke Desa Apps.

**Trigger Sirine:**

- Semua warga (semua role) dapat men-trigger sirine.
- Mekanisme: tahan tombol 3 detik → muncul dialog konfirmasi → konfirmasi → trigger.
- Trigger berlaku untuk se-RT dari akun yang men-trigger, bukan hanya rumah sendiri.
- Saat trigger: (1) Backend Next.js memanggil **Tuya OpenAPI (REST)** secara paralel untuk mengirim command `switch_1: true` ke semua `SireneDevice` terdaftar di RT tersebut (dengan auto-refresh token bila mendekati kedaluwarsa). (2) Log aktivasi (`SireneLog`) disimpan ke DB (siapa, kapan, RT mana). (3) Backend mem-publish event ke Redis → Realtime Service meneruskan event Socket.io ke semua user se-RT yang app-nya terbuka → audio alarm berbunyi. (4) Web push notification dikirim ke semua user se-RT yang terdaftar push subscription-nya.
- Sirine dapat dimatikan oleh siapa pun di RT tersebut dengan tombol deaktivasi: backend memanggil Tuya OpenAPI (`switch_1: false`) ke semua `SireneDevice` se-RT, memperbarui `SireneLog` menjadi `DEACTIVATED`, dan menyiarkan event deaktivasi ke PWA se-RT.
- Alert teks onboarding: *"Riwayat penyalaan sirine dicatat. Jangan membuat laporan palsu."*

### FR-07 Pengaduan Warga

- Warga memilih target pengaduan: RT atau RW.
- Jika target RT, pengaduan masuk ke RT dari RT si pengirim.
- Warga dapat memilih mode anonim. Jika anonim, nama dan identitas pengirim tidak ditampilkan kepada penerima, namun tetap tersimpan di database untuk keperluan audit.
- Pengaduan memiliki status: `OPEN` → `IN_PROGRESS` → `RESOLVED` / `DISMISSED`.
- RT/RW dapat memberi respons tertulis pada pengaduan yang masuk.
- Pengirim mendapat notifikasi saat pengaduannya direspons atau statusnya berubah.

### FR-08 PWA & Web Landing Page (Desa Apps)

- Halaman Web Landing Page publik menggunakan nama umum **Desa Apps** (tanpa menuliskan nomor RW tertentu) dengan desain responsif untuk **Desktop (`1440px`, dilengkapi QR Code pemindaian HP)** dan **Mobile (`390px`)**.
- Landing Page hanya menampilkan informasi aplikasi, daftar fitur utama, panduan pemasangan Android (Chrome) dan iPhone (Safari), serta tombol **Unduh & Pasang Aplikasi** — **tidak ada tombol Masuk/Daftar** di Landing Page.
- Akses akun warga (Masuk & Daftar KK) hanya terbuka setelah aplikasi dipasang dan dijalankan sebagai PWA.
- Manifest.json dan Service Worker terkonfigurasi dengan benar.
- Aplikasi dapat diakses offline untuk halaman-halaman yang sudah di-cache (setidaknya halaman utama dan berita).
- Push notification menggunakan Web Push API (VAPID keys) tanpa Firebase.

## 6. Arsitektur Sistem

&#91;embedded content: Arsitektur sistem — 5 service Docker di balik Nginx reverse proxy\]

Semua service berjalan dalam Docker Compose di satu VPS (`web`, `realtime`, `postgres`, `redis`, `minio`). Nginx menjadi single entry point yang mem-proxy `/` ke Next.js dan `/ws/` ke Realtime Service. Redis menjadi jembatan pub/sub antara Next.js API dan Realtime Service agar tidak ada coupling langsung, sementara kontrol perangkat sirine fisik dilakukan backend Next.js langsung ke **Tuya OpenAPI (REST)** melalui HTTPS.

**Alur data sirine:** Warga trigger via Next.js API → Next.js mengirim perintah `switch_1` ke **Tuya OpenAPI (REST)** untuk menyalakan/mematikan Smart Breaker se-RT + menyimpan `SireneLog` + mengirim Web Push + publish event ke Redis → Realtime Service subscribe Redis → emit Socket.io ke browser/PWA warga se-RT.

## 7. Database Schema

Database: PostgreSQL. ORM: Prisma. Skema berikut adalah schema final untuk MVP.

```
model RT {
  id             String          @id @default(cuid())
  nomor_rt       Int             @unique
  created_at     DateTime        @default(now())
  kartu_keluarga KartuKeluarga[]
  users          User[]
  sirene_devices SireneDevice[]
  sirene_logs    SireneLog[]
  pengaduan      Pengaduan[]
}

model KartuKeluarga {
  id              String         @id @default(cuid())
  no_kk           String         @unique
  rt_id           String
  alamat_lengkap  String
  status          KKStatus       @default(PENDING_RT)
  rejected_reason String?
  rt_approved_by  String?
  rt_approved_at  DateTime?
  rw_approved_by  String?
  rw_approved_at  DateTime?
  created_at      DateTime       @default(now())
  rt              RT             @relation(fields: [rt_id], references: [id])
  rt_approver     User?          @relation("KKRtApprover", fields: [rt_approved_by], references: [id])
  rw_approver     User?          @relation("KKRwApprover", fields: [rw_approved_by], references: [id])
  users           User[]
  sirene_devices  SireneDevice[]
}

enum KKStatus { PENDING_RT APPROVED_RT APPROVED REJECTED }

model User {
  id                     String        @id @default(cuid())
  kk_id                  String
  rt_id                  String
  nama_lengkap           String
  nik                    String?       @unique
  jenis_kelamin          JenisKelamin?
  tanggal_lahir          DateTime?
  email                  String?       @unique
  password_hash          String?
  role                   Role
  hubungan_kk            HubunganKK    @default(ANGGOTA)
  no_hp                  String?
  status_anggota         StatusAnggota @default(APPROVED)
  member_rejected_reason String?
  member_approved_by     String?
  member_approved_at     DateTime?
  is_active              Boolean       @default(false)
  created_at             DateTime      @default(now())
  kk                       KartuKeluarga         @relation(fields: [kk_id], references: [id])
  rt                       RT                    @relation(fields: [rt_id], references: [id])
  kk_rt_approvals          KartuKeluarga[]       @relation("KKRtApprover")
  kk_rw_approvals          KartuKeluarga[]       @relation("KKRwApprover")
  pengajuan_surat          PengajuanSurat[]      @relation("SuratPemohon")
  surat_rt_approvals       PengajuanSurat[]      @relation("SuratRtApprover")
  surat_rw_approvals       PengajuanSurat[]      @relation("SuratRwApprover")
  surat_uploads            PengajuanSurat[]      @relation("SuratSekretarisUploader")
  berita_authored          Berita[]
  laporan_uploaded         LaporanKeuangan[]
  transaksi_kas            TransaksiKas[]
  permintaan_sandi         PermintaanUbahSandi[] @relation("SandiPemohon")
  sandi_approvals          PermintaanUbahSandi[] @relation("SandiApprover")
  push_subscriptions       PushSubscription[]
  sirene_devices           SireneDevice[]
  sirene_triggered_logs    SireneLog[]           @relation("SireneTriggeredBy")
  sirene_deactivated_logs  SireneLog[]           @relation("SireneDeactivatedBy")
  pengaduan                Pengaduan[]               @relation("PengaduanPelapor")
  pengaduan_responses      Pengaduan[]               @relation("PengaduanResponder")
  pengaduan_audit_accesses PengaduanAuditLog[]
  perubahan_requested      PermintaanPerubahanData[] @relation("PerubahanRequester")
  perubahan_targeted       PermintaanPerubahanData[] @relation("PerubahanTargetUser")
  perubahan_approved       PermintaanPerubahanData[] @relation("PerubahanApprover")
  @@index([rt_id, status_anggota])
}

enum JenisKelamin { LAKI_LAKI PEREMPUAN }
enum StatusAnggota { PENDING_RT APPROVED REJECTED MENINGGAL PINDAH }
enum JenisPerubahanData { EDIT_PRIBADI EDIT_KK EDIT_ANGGOTA HAPUS_ANGGOTA }
enum StatusPerubahanData { PENDING_RT APPROVED REJECTED }
enum Role { RW RT BENDAHARA SEKRETARIS WARGA }
enum HubunganKK { KEPALA_KELUARGA ANGGOTA }

model PermintaanPerubahanData {
  id              String              @id @default(cuid())
  jenis           JenisPerubahanData
  kk_id           String
  rt_id           String
  requested_by    String
  target_user_id  String?
  payload         Json
  status          StatusPerubahanData @default(PENDING_RT)
  approved_by     String?
  rejected_reason String?
  created_at      DateTime            @default(now())
  resolved_at     DateTime?
  kk              KartuKeluarga       @relation(fields: [kk_id], references: [id])
  rt              RT                  @relation(fields: [rt_id], references: [id])
  requester       User                @relation("PerubahanRequester", fields: [requested_by], references: [id])
  target_user     User?               @relation("PerubahanTargetUser", fields: [target_user_id], references: [id])
  approver        User?               @relation("PerubahanApprover", fields: [approved_by], references: [id])
  @@index([rt_id, status])
  @@index([kk_id, status])
}

model PermintaanUbahSandi {
  id                String          @id @default(cuid())
  user_id           String
  new_password_hash String
  approver_role     ApproverRole
  status            StatusUbahSandi @default(PENDING)
  approved_by       String?
  rejected_reason   String?
  created_at        DateTime        @default(now())
  resolved_at       DateTime?
  user              User            @relation("SandiPemohon", fields: [user_id], references: [id])
  approver          User?           @relation("SandiApprover", fields: [approved_by], references: [id])
  @@index([status, approver_role])
}

enum ApproverRole { RT RW }
enum StatusUbahSandi { PENDING APPROVED REJECTED }

model PushSubscription {
  id       String @id @default(cuid())
  user_id  String
  endpoint String @unique
  p256dh   String
  auth     String
  user     User   @relation(fields: [user_id], references: [id])
}

model JenisSurat {
  id        String           @id @default(cuid())
  nama      String           @unique
  deskripsi String
  is_active Boolean          @default(true)
  pengajuan PengajuanSurat[]
}

model PengajuanSurat {
  id                     String      @id @default(cuid())
  user_id                String
  jenis_surat_id         String
  keperluan              String
  status                 SuratStatus @default(PENDING_RT)
  rejected_reason        String?
  rt_approved_by         String?
  rt_approved_at         DateTime?
  rw_approved_by         String?
  rw_approved_at         DateTime?
  file_surat_url         String?
  sekretaris_uploaded_by String?
  sekretaris_uploaded_at DateTime?
  created_at             DateTime    @default(now())
  updated_at             DateTime    @updatedAt
  user                   User        @relation("SuratPemohon", fields: [user_id], references: [id])
  jenis_surat            JenisSurat  @relation(fields: [jenis_surat_id], references: [id])
  rt_approver            User?       @relation("SuratRtApprover", fields: [rt_approved_by], references: [id])
  rw_approver            User?       @relation("SuratRwApprover", fields: [rw_approved_by], references: [id])
  sekretaris_uploader    User?       @relation("SuratSekretarisUploader", fields: [sekretaris_uploaded_by], references: [id])
}

enum SuratStatus { PENDING_RT APPROVED_RT APPROVED_RW COMPLETED REJECTED }

model Berita {
  id            String    @id @default(cuid())
  judul         String
  konten        String    @db.Text
  thumbnail_url String?
  author_id     String
  is_published  Boolean   @default(false)
  published_at  DateTime?
  created_at    DateTime  @default(now())
  author        User      @relation(fields: [author_id], references: [id])
}

model LaporanKeuangan {
  id            String         @id @default(cuid())
  judul         String
  periode_bulan Int
  periode_tahun Int
  file_url      String?
  uploaded_by   String
  created_at    DateTime       @default(now())
  uploader      User           @relation(fields: [uploaded_by], references: [id])
  transaksi     TransaksiKas[]
  @@unique([periode_bulan, periode_tahun])
}

model TransaksiKas {
  id            String          @id @default(cuid())
  laporan_id    String?
  jenis         JenisTransaksi
  keterangan    String
  nominal       Int
  tanggal       DateTime
  periode_bulan Int
  periode_tahun Int
  created_by    String
  created_at    DateTime        @default(now())
  laporan       LaporanKeuangan? @relation(fields: [laporan_id], references: [id])
  creator       User            @relation(fields: [created_by], references: [id])
  @@index([periode_tahun, periode_bulan])
}

enum JenisTransaksi { PEMASUKAN PENGELUARAN }

model SireneDevice {
  id                    String        @id @default(cuid())
  user_id               String
  kk_id                 String
  rt_id                 String
  device_name           String
  tuya_device_id        String        @unique
  tuya_access_token     String        @db.Text
  tuya_refresh_token    String        @db.Text
  tuya_token_expires_at DateTime
  is_online             Boolean       @default(false)
  last_seen_at          DateTime?
  created_at            DateTime      @default(now())
  user                  User          @relation(fields: [user_id], references: [id])
  kk                    KartuKeluarga @relation(fields: [kk_id], references: [id])
  rt                    RT            @relation(fields: [rt_id], references: [id])
}

// 1 kejadian sirine = 1 baris; status ACTIVE saat menyala dan berubah ke DEACTIVATED saat dimatikan
model SireneLog {
  id                     String       @id @default(cuid())
  triggered_by_user_id   String
  rt_id                  String
  status                 SireneStatus @default(ACTIVE)
  triggered_at           DateTime     @default(now())
  deactivated_at         DateTime?
  deactivated_by_user_id String?
  rt                     RT           @relation(fields: [rt_id], references: [id])
  triggered_by           User         @relation("SireneTriggeredBy", fields: [triggered_by_user_id], references: [id])
  deactivated_by         User?        @relation("SireneDeactivatedBy", fields: [deactivated_by_user_id], references: [id])
  @@index([rt_id, status])
}

enum SireneStatus { ACTIVE DEACTIVATED }

model Pengaduan {
  id            String              @id @default(cuid())
  user_id       String
  target        PengaduanTarget
  rt_id         String?
  judul         String
  isi           String              @db.Text
  is_anonymous  Boolean             @default(false)
  status        PengaduanStatus     @default(OPEN)
  response_text String?
  responded_by  String?
  responded_at  DateTime?
  created_at    DateTime            @default(now())
  user          User                @relation("PengaduanPelapor", fields: [user_id], references: [id])
  rt            RT?                 @relation(fields: [rt_id], references: [id])
  responder     User?               @relation("PengaduanResponder", fields: [responded_by], references: [id])
  audit_logs    PengaduanAuditLog[]
}

model PengaduanAuditLog {
  id                  String    @id @default(cuid())
  pengaduan_id        String
  accessed_by_user_id String
  reason              String?
  accessed_at         DateTime  @default(now())
  pengaduan           Pengaduan @relation(fields: [pengaduan_id], references: [id])
  accessed_by         User      @relation(fields: [accessed_by_user_id], references: [id])
}

enum PengaduanTarget { RT RW }
enum PengaduanStatus { OPEN IN_PROGRESS RESOLVED DISMISSED }
```

## 8. Tech Stack

| Layer | Teknologi | Versi | Alasan |
| --- | --- | --- | --- |
| Fullstack Framework | Next.js (App Router) | 15.x | Stack default, self-hostable di VPS |
| Styling | Tailwind CSS + shadcn/ui | 4.x | Produktif, accessible, komponen siap pakai |
| Autentikasi | Auth.js | v5 | Native Next.js, session-based, credentials provider |
| ORM | Prisma | 6.x | Type-safe, migration terstruktur |
| Database | PostgreSQL | 16 | Relational, ACID, cocok untuk approval chain |
| File Storage | MinIO | Latest | Self-hosted, S3-compatible API, gratis |
| Realtime Service | Node.js + Socket.io | — | Service terpisah, persistent WebSocket connection ke PWA |
| Integrasi IoT Sirine | Tuya OpenAPI (REST + OAuth 2.0) | v2.0 | Kontrol Smart Breaker WiFi (MS-290) via Tuya Cloud tanpa broker MQTT terpisah |
| Pub/Sub & Ephemeral Store | Redis | 7.x | Jembatan Next.js ↔ Realtime Service, OAuth state anti-CSRF (TTL 10m), & session revocation |
| Push Notification | web-push (VAPID) | — | Web Push API native, tanpa Firebase |
| Containerization | Docker + Docker Compose | — | Semua service terisolasi, mudah deploy |
| Reverse Proxy | Nginx + Certbot | — | SSL termination + routing multi-service |
| Deployment Target | VPS (Ubuntu 24) | — | Kontrol penuh, cocok untuk persistent WebSocket |

## 9. Non-Functional Requirements & Catatan Teknis

### NFR-01 Keamanan

- Password disimpan menggunakan bcrypt (min. 12 salt rounds).
- **Auth.js v5 Session Invalidation:** Karena provider `Credentials` secara default memakai JWT (*stateless*), sistem wajib menerapkan *server-side session/revocation store* di Redis (menyimpan `session_id` aktif atau daftar token yang dicabut) sehingga logout dan reset password benar-benar membatalkan sesi 30 hari di server.
- Semua API route memvalidasi session dan role sebelum memproses request (middleware-level check).
- File upload divalidasi tipe dan ukurannya di server (PDF/image, maks. 10MB per file).
- **Akses File Privat MinIO:** Pisahkan bucket/prefix antara file privat (`surat-privat`) dan file lingkup RW (`berita`, `keuangan`). File surat warga tidak boleh diakses lewat URL publik; unduhan wajib melalui proxy API Next.js atau *presigned URL* berumur pendek (maks. 60 detik) setelah memvalidasi session dan kepemilikan `user_id`.
- **Keamanan Integrasi Tuya OpenAPI & OAuth 2.0:** `tuya_access_token` (berlaku 2 jam) dan `tuya_refresh_token` (berlaku 30 hari) wajib dienkripsi dengan **AES-256-GCM** menggunakan `TUYA_TOKEN_ENCRYPTION_KEY` sebelum disimpan ke PostgreSQL. Setiap panggilan Tuya OpenAPI ditandatangani menggunakan **HMAC-SHA256** dengan `TUYA_CLIENT_SECRET` di sisi server.
- OAuth `state` anti-CSRF saat pairing Tuya disimpan di Redis, berlaku 10 menit (TTL 600 detik), dan bersifat *single-use* (langsung dihapus saat callback).
- **Keamanan Ubah Kata Sandi (Approval Berjenjang):** Permintaan ubah sandi menyimpan `new_password_hash` (bcrypt min. 12 salt rounds), dibatasi rate limit pengajuan per user, hanya dapat disetujui oleh pihak berwenang (`RT` untuk warga RT-nya, `RW` untuk `RT`/`BENDAHARA`/`SEKRETARIS`, dan `Admin` untuk `RW`), serta langsung mencabut seluruh sesi aktif user tersebut di Redis saat disetujui.
- Input di semua form disanitasi untuk mencegah XSS.
- HTTPS wajib di semua endpoint (Certbot/Let's Encrypt).
- Identitas warga anonim pada pengaduan hanya dapat diakses oleh RW (bukan RT) dan hanya untuk keperluan audit dengan mencatat baris ke tabel `PengaduanAuditLog`.

### NFR-02 Performa

- Halaman utama (berita, dashboard) target Time to Interactive < 3 detik pada koneksi 4G.
- Latency sirine (dari trigger ke device IoT berbunyi): target < 2 detik dalam kondisi jaringan normal.
- Latency notifikasi push: bergantung pada Web Push API browser, estimasi 1–5 detik.

### NFR-03 Ketersediaan

- Target uptime: 99% (downtime maks. \~7 jam/bulan).
- Docker Compose restart policy `always` untuk semua service kritis.
- Backup PostgreSQL otomatis harian via cron job ke volume terpisah.

### NFR-04 Skalabilitas

- Arsitektur single-tenant untuk MVP. Jika di masa depan ingin multi-tenant, schema database perlu ditambahkan `rw_id` di setiap tabel utama.
- Realtime Service dapat di-scale secara horizontal dengan Redis adapter untuk Socket.io jika dibutuhkan.

### NFR-05 Limitasi iOS PWA — Wajib Dikomunikasikan ke Klien

| Kondisi | Android PWA | iOS PWA |
| --- | --- | --- |
| Push notifikasi saat app tertutup | ✓ Full | ✓ Hanya iOS 16.4+, harus install ke homescreen |
| Alarm audio otomatis saat app tertutup | ✓ | ✗ iOS memblokir autoplay tanpa interaksi user |
| Alarm audio saat app terbuka (foreground) | ✓ | ✓ |

Rekomendasi onboarding: tampilkan banner saat install yang menjelaskan limitasi iOS dan instruksikan user untuk tidak menutup app jika ingin alarm audio berfungsi optimal.

### NFR-06 Struktur Project

```
rw-app/
├── apps/
│   ├── web/                 # Next.js 15 (App Router)
│   │   ├── app/
│   │   │   ├── (auth)/
│   │   │   ├── (dashboard)/
│   │   │   │   ├── surat/
│   │   │   │   ├── berita/
│   │   │   │   ├── keuangan/
│   │   │   │   ├── sirine/
│   │   │   │   ├── pengaduan/
│   │   │   │   └── warga/
│   │   │   └── api/
│   │   │       ├── auth/
│   │   │       ├── surat/
│   │   │       ├── sirine/
│   │   │       ├── pengaduan/
│   │   │       └── devices/tuya/
│   │   └── prisma/
│   │       └── schema.prisma
│   └── realtime/            # Socket.io realtime service (Node.js)
│       └── src/
│           ├── index.ts
│           ├── sirene.types.ts
│           └── socket.server.ts
├── nginx/
│   └── default.conf
├── docker-compose.yml
└── .env
```

### NFR-07 Fase Pengembangan (Urutan Implementasi)

1. Setup project — monorepo, Docker Compose, Prisma migration, Auth.js
2. Registrasi KK + approval flow
3. Pengajuan surat — 4-step state machine
4. Berita, laporan keuangan, pengaduan
5. PWA + push notification (Service Worker, VAPID)
6. Sirine IoT — Realtime Service (Socket.io + Redis) & integrasi Tuya OpenAPI OAuth (Smart Breaker MS-290) (paling kompleks, dikerjakan setelah fondasi solid)
