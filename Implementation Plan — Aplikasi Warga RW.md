# Implementation Plan — Aplikasi Warga RW (Desa Apps)

Dokumen ini menjadi panduan eksekusi bertahap pengembangan **Desa Apps** berdasarkan [PRD — Aplikasi Warga RW.md](./PRD%20%E2%80%94%20Aplikasi%20Warga%20RW.md) dan [Design System — Aplikasi Warga RW.md](./Design%20System%20%E2%80%94%20Aplikasi%20Warga%20RW.md).

---

## Prinsip Arsitektur & Standar Pengembangan

- **Separation of Concerns:** UI (`apps/web/src/app/**`, `apps/web/src/components/**`) → Route Handlers (`apps/web/src/app/api/**`) → Business Logic (`apps/web/src/services/**`) → Infrastructure Clients (`apps/web/src/lib/{prisma,redis,minio,tuya,web-push}.ts`).
- **Validasi Input & RBAC:** Validasi seluruh body/query dengan `zod`; verifikasi session + role + scope RT melalui helper terpusat (`src/lib/rbac.ts`).
- **Keamanan & Performa:** Hindari *N+1 query* (gunakan `include`/`select` yang terukur), sanitasi input, jangan *hardcode* kredensial/API key (seluruh konfigurasi sensitif di `.env`), serta jangan mengekspos stack trace pada respons error API.
- **Standar UI Resmi (shadcn/ui):** Seluruh komponen UI di semua halaman (termasuk Fase 3–6) wajib menggunakan komponen resmi **shadcn/ui** (`npx shadcn@latest add ...`, style `new-york`, base `radix`, ikon `lucide-react`) dan semantic tokens Tailwind v4 di `globals.css` (seperti `FieldGroup`/`Field`, `Card`, `Select`, `Tabs`, `Alert`, `Badge`, `Empty`, `Spinner`), tanpa elemen `<select>`/`<textarea>` mentah atau kelas warna hex *hardcode*.
- **Standar UX Mobile PWA:** Khusus layar dalam aplikasi (`/(auth)` & `/(dashboard)`), gunakan skala tipografi ringkas dan proporsional untuk layar mobile (`max-w-md`), 100% ikon Lucide (tanpa emoji), kontras tinggi, serta kartu lega yang mudah dipindai.

---

## Fase 1 — Setup Awal & Fondasi *(Selesai)*

- [x] Inisialisasi monorepo npm workspaces (`apps/web` + `apps/realtime`).
- [x] Konfigurasi Docker Compose 5 service (`web`, `realtime`, `postgres`, `redis`, `minio`) + reverse proxy `nginx` dan `.dockerignore`.
- [x] Skema Prisma (`schema.prisma`, termasuk kolom Tuya OAuth pada `SireneDevice`) dan skrip `seed.ts`.
- [x] Autentikasi Auth.js v5 (`Credentials`), sesi 30 hari, dan *server-side session revocation* via Redis.
- [x] Tailwind CSS v4 + komponen dasar shadcn/ui + logo resmi **Desa Apps**.
- [x] Web Landing Page responsif (`/`), halaman login (`/masuk`), dan shell awal `/beranda`.

**Catatan Prasyarat Manual Sebelum Menguji Fitur Fase 2+:**
- Pastikan migrasi database (`npm -w apps/web exec prisma migrate dev -- --name sirene_tuya_oauth`) dan seed awal (`npm -w apps/web exec tsx prisma/seed.ts`) sudah dijalankan manual pada database lokal.

---

## Fase 2 — Registrasi KK, Persetujuan Berjenjang, Kelola Pengurus & Ubah Kata Sandi *(Selesai)*

### 1. Fondasi Shared Auth, RBAC & Error Handling
- [x] `apps/web/src/lib/rbac.ts` — helper verifikasi session aktif, role yang diizinkan, scope RT, dan aturan *fallback* Ketua RW untuk persetujuan level RT.
- [x] `apps/web/src/lib/api-response.ts` — formatter respons JSON & penanganan error terstandar (HTTP 400/401/403/404/409/500 tanpa membocorkan detail internal).
- [x] `apps/web/src/app/forbidden/page.tsx` — halaman 403 ramah warga ketika role tidak memiliki akses.

### 2. Registrasi KK Satu Jalur & Cek Status
- [x] `GET /api/rt` — mengambil daftar RT aktif untuk dropdown pendaftaran.
- [x] `POST /api/kk/register` — validasi Zod, hash password (`bcryptjs` min. 12 rounds), transaksi Prisma membuat `KartuKeluarga` (`PENDING_RT`) + minimal 1 `User` (`WARGA`, `is_active: false`).
- [x] `GET /api/kk/status` — memeriksa status pendaftaran berdasarkan No. KK / email (`PENDING_RT`, `APPROVED_RT`, `APPROVED`, `REJECTED` + alasan penolakan).
- [x] UI `/daftar` — form registrasi 1 jalur KK + tambah/hapus anggota keluarga (`KEPALA_KELUARGA` / `ANGGOTA`).
- [x] UI `/status-pendaftaran` — layar cek progres persetujuan KK.

### 3. Approval Registrasi KK (RT → RW + Fallback RW)
- [x] `GET /api/warga/kk` — daftar pengajuan KK & warga terdaftar (RT hanya melihat RT-nya; RW melihat seluruh RT).
- [x] `PATCH /api/warga/kk/[id]/approve` — RT mengubah `PENDING_RT → APPROVED_RT`; RW mengubah `APPROVED_RT → APPROVED` (atau fallback dari `PENDING_RT → APPROVED`) sekaligus mengaktifkan `is_active = true` bagi seluruh anggota KK.
- [x] `PATCH /api/warga/kk/[id]/reject` — penolakan KK dengan `rejected_reason` wajib diisi.
- [x] UI `/warga` — tab *Persetujuan KK* dan *Daftar Warga* (RT & RW).

### 4. Kelola Pengurus (Khusus Ketua RW)
- [x] `GET /api/pengurus` — daftar warga aktif (`APPROVED`) beserta jabatan saat ini (`RT`, `SEKRETARIS`, `BENDAHARA`, `WARGA`).
- [x] `PATCH /api/pengurus/[userId]/role` — menetapkan/mencabut jabatan pengurus ke/dari `WARGA` tanpa menghapus akun/KK, serta membatalkan sesi aktif user di Redis agar role baru langsung berlaku.
- [x] UI `/profil/kelola-pengurus` — manajemen penetapan & pergantian jabatan pengurus oleh Ketua RW.

### 5. Perubahan Kata Sandi Berbasis Approval (Tanpa OTP)
- [x] `POST /api/auth/password-reset-request` — rate limit pengajuan di Redis, menyimpan `new_password_hash` pada `PermintaanUbahSandi` dengan `approver_role` otomatis (`RT` untuk `WARGA`, `RW` untuk pengurus `RT`/`BENDAHARA`/`SEKRETARIS`).
- [x] `GET /api/auth/password-reset-requests` & `PATCH /api/auth/password-reset-requests/[id]` — approve memperbarui `User.password_hash` dan mencabut seluruh sesi aktif user di Redis; reject wajib mengisi alasan.
- [x] UI `/ubah-sandi` — form pengajuan kata sandi baru (tautan dari `/masuk`) + informasi kontak Admin untuk akun Ketua RW.
- [x] UI `/warga/persetujuan-sandi` — daftar persetujuan permintaan ubah kata sandi untuk Ketua RT dan Ketua RW.

### 6. Manajemen Anggota Keluarga & Pencatatan Penduduk (Dengan / Tanpa Akun)
- [x] `schema.prisma` — penambahan `nik`, `jenis_kelamin`, `tanggal_lahir`, `status_anggota` (`PENDING_RT` / `APPROVED` / `REJECTED`), serta `email`/`password_hash` nullable pada `User`.
- [x] `GET/POST /api/keluarga` & `PATCH /api/keluarga/[memberId]/account` — Kepala Keluarga (semua role termasuk RW) menambah anggota baru (dengan akun atau data penduduk saja) serta membuatkan akun login untuk anggota yang sudah disetujui.
- [x] `GET /api/warga/anggota` & `PATCH /api/warga/anggota/[id]/{approve,reject}` — persetujuan/penolakan anggota keluarga baru oleh Ketua RT (atau fallback RW).
- [x] UI `/profil/keluarga`, pembaruan `/daftar` (toggle Switch buat akun pada anggota ke-2 dst.), `/profil`, dan tab **Anggota** pada `/warga`.

### 7. Edit Data Pribadi/Keluarga, Hapus Anggota (Soft-Archive) & Progressive Disclosure UI
- [x] `schema.prisma` — `PermintaanPerubahanData` (`EDIT_PRIBADI`, `EDIT_KK`, `EDIT_ANGGOTA`, `HAPUS_ANGGOTA`) + `StatusAnggota` (`MENINGGAL`, `PINDAH`).
- [x] `GET/POST /api/perubahan-data` & `GET/PATCH /api/warga/perubahan/[id]` — alur pengajuan & persetujuan RT (plus cabut sesi Redis pada arsip anggota).
- [x] UI Progressive Disclosure berbasis shadcn `Sheet` di `/profil`, `/profil/keluarga`, `/profil/kelola-pengurus`, dan `/warga` (kartu ringkas 2 baris, detail & perbandingan Sebelum → Sesudah di Bottom Sheet).

---

## Fase 3 — Pengajuan Surat Administrasi 4-Step State Machine *(FR-03)*

### 1. Integrasi Object Storage (MinIO)
- [x] `apps/web/src/lib/minio.ts` — S3 client MinIO, memastikan bucket `surat-privat` (privat) & `rw-publik`, validasi tipe file (`PDF`, `JPG`, `PNG`) dan batas ukuran maks. `10MB` di server.

### 2. API Pengajuan & Pemrosesan Surat
- [x] `GET /api/jenis-surat` — daftar jenis surat aktif.
- [x] `GET /api/surat` & `POST /api/surat` — warga melihat riwayat miliknya dan mengajukan surat baru (`PENDING_RT`); RT/RW/Sekretaris melihat antrean sesuai kewenangan.
- [x] `PATCH /api/surat/[id]/approve-rt` (`PENDING_RT → APPROVED_RT`, scope RT + fallback RW).
- [x] `PATCH /api/surat/[id]/approve-rw` (`APPROVED_RT → APPROVED_RW`, khusus RW).
- [x] `PATCH /api/surat/[id]/reject` — penolakan oleh RT/RW dengan alasan wajib.
- [x] `POST /api/surat/[id]/upload` — khusus `SEKRETARIS` untuk surat `APPROVED_RW`, mengunggah berkas ke `surat-privat` dan mengubah status ke `COMPLETED`.
- [x] `GET /api/surat/[id]/download` — memvalidasi kepemilikan `user_id` (atau pengurus berwenang) sebelum menyalurkan berkas / menerbitkan *presigned URL* berumur maks. 60 detik.

### 3. UI Pengajuan Surat
- [x] UI `/surat` — daftar pengajuan milik sendiri dan tab antrean persetujuan/unggah sesuai role.
- [x] Form pengajuan surat berbentuk Bottom Sheet di `/surat` (route `/surat/baru` dialihkan ke `/surat?ajukan=1`).
- [x] UI `/surat/[id]` — timeline 4 langkah status surat, alasan penolakan (jika ditolak), dan tombol aksi/unduh.

---

## Fase 4 — Berita Warga, Laporan Keuangan Digital & Pengaduan Semi-Anonim *(FR-04, FR-05, FR-07)*

### 1. Berita Warga
- [x] `GET/POST /api/berita` & `GET/PATCH/DELETE /api/berita/[id]` — CRUD oleh `RW`, `RT`, `SEKRETARIS`; upload thumbnail opsional ke bucket `rw-publik`; warga hanya melihat berita berstatus `is_published = true`.
- [x] UI `/berita`, `/berita/[id]`, dan `/berita/kelola`.

### 2. Laporan Keuangan RW (Ringkasan & Rincian di Layar + PDF Opsional)
- [x] `GET /api/keuangan?bulan=&tahun=` — menghitung **Saldo Akhir**, **Total Pemasukan**, **Total Pengeluaran**, daftar `TransaksiKas`, dan URL lampiran PDF resmi (jika ada).
- [x] `POST/PATCH/DELETE /api/keuangan/transaksi` — pencatatan `PEMASUKAN` / `PENGELUARAN` khusus `BENDAHARA`.
- [x] `POST /api/keuangan/lampiran` — unggah PDF resmi opsional per periode (maks. 1 PDF per bulan/tahun, menggantikan lampiran lama di `rw-publik`).
- [x] UI `/keuangan` — pemilih periode bulan/tahun, 3 kartu ringkasan, filter tab (`Semua` | `Masuk` | `Keluar`), daftar rincian transaksi, serta tombol opsional *"Lihat Lampiran Resmi (PDF)"*.
- [x] UI `/keuangan/catat` — form tambah/edit transaksi kas dan unggah PDF opsional untuk Bendahara.

### 3. Pengaduan Warga (Semi-Anonim + Audit Log)
- [x] `GET/POST /api/pengaduan` — pilihan target `RT` atau `RW` dan mode anonim; identitas pelapor disembunyikan di response API penerima bila `is_anonymous = true`.
- [x] `PATCH /api/pengaduan/[id]/respond` — respons tertulis dan pembaruan status (`OPEN → IN_PROGRESS → RESOLVED / DISMISSED`) oleh RT (khusus pengaduan ke RT-nya) atau RW.
- [x] `POST /api/pengaduan/[id]/audit-identity` — khusus `RW`, wajib menyertakan alasan audit (`reason`), otomatis mencatat baris baru pada `PengaduanAuditLog`.
- [x] UI `/pengaduan`, `/pengaduan/baru` (dialihkan ke drawer `/pengaduan?buat=1`), dan `/pengaduan/[id]`.

---

## Fase 5 — PWA Offline, Service Worker & Web Push Notification *(FR-08)*

- [x] `apps/web/public/sw.js` — Service Worker untuk caching shell & halaman berita/beranda offline, serta event `push` & `notificationclick`.
- [x] Registrasi Service Worker + prompt izin notifikasi ramah lansia di layout dashboard.
- [x] `apps/web/src/lib/web-push.ts` — wrapper `web-push` menggunakan VAPID keys (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`).
- [x] `POST/DELETE /api/push/subscribe` — menyimpan/menghapus `PushSubscription` per user/device.
- [x] Integrasi pengiriman Web Push pada event: approval/penolakan KK, progres/selesai surat, permintaan/hasil ubah sandi, respons pengaduan, berita terbit, dan sirine darurat *(hook `sendPushToRt` siap digunakan di Fase 6)*.
- [x] Banner onboarding/catatan khusus iOS PWA terkait limitasi autoplay audio alarm saat aplikasi tertutup.

---

## Fase 6 — Sirine Darurat IoT (Tuya OpenAPI OAuth Model B + Realtime Socket.io) *(FR-06)*

### 1. Enkripsi Token, Tuya OpenAPI Client & Device Pairing (Model B)
- [ ] `apps/web/src/lib/crypto.ts` — enkripsi & dekripsi **AES-256-GCM** untuk `tuya_access_token` (2 jam) dan `tuya_refresh_token` (30 hari) menggunakan `TUYA_TOKEN_ENCRYPTION_KEY`.
- [ ] `apps/web/src/lib/tuya.ts` — penandatanganan request **HMAC-SHA256** (`TUYA_CLIENT_SECRET`), penukaran *authorization code* OAuth, auto-refresh token, pengambilan daftar Smart Breaker Tuya, serta perintah kontrol `switch_1` ON/OFF.
- [ ] `GET /api/devices/tuya/authorize` — membuat OAuth `state` anti-CSRF di Redis (TTL 600 detik, *single-use*) dan redirect ke Tuya Smart Life (`auth.tuya.com`).
- [ ] `GET /api/devices/tuya/callback` — validasi & hapus `state` di Redis, tukar kode OAuth, enkripsi token, dan tampilkan pemilihan perangkat Smart Breaker.
- [ ] `GET/POST/DELETE /api/devices/sirene` — mendaftarkan/menghapus `SireneDevice` (`tuya_device_id`, `device_name`, terikat ke `user_id`, `kk_id`, `rt_id`).
- [ ] UI `/profil/sirine` — tombol *"Hubungkan Tuya Smart Life"*, panduan migrasi satu kali bagi pengguna **BIOTA Smart Home**, dan daftar Smart Breaker terdaftar.

### 2. Trigger/Deaktivasi Sirine & Alarm Realtime Se-RT
- [ ] `POST /api/sirene/trigger` — memanggil Tuya OpenAPI secara paralel (`switch_1: true`) untuk seluruh `SireneDevice` di RT terkait (dengan auto-refresh token), mencatat `SireneLog` (`ACTIVE`), mengirim Web Push se-RT, dan mem-publish event ke Redis channel `sirene:events`.
- [ ] `POST /api/sirene/deactivate` — memanggil Tuya OpenAPI secara paralel (`switch_1: false`), memperbarui `SireneLog` menjadi `DEACTIVATED`, dan menyiarkan event deaktivasi ke Redis/Socket.io.
- [ ] `GET /api/sirene/logs` — riwayat aktivasi sirine (warga & RT melihat RT-nya; RW, Sekretaris, Bendahara melihat seluruh RT).
- [ ] Integrasi klien Socket.io di `(dashboard)/layout.tsx` (join room `rt:<rtId>`, mendengar `sirene:update`, memutar alarm Web Audio API + menampilkan overlay darurat layar penuh dengan tombol matikan).
- [ ] UI `/beranda` (tombol sirine tahan 3 detik + dialog konfirmasi + peringatan onboarding *"Riwayat penyalaan sirine dicatat. Jangan membuat laporan palsu."*) & `/sirine/riwayat`.

---

## Standar Verifikasi Setiap Fase

Setiap fase dinyatakan selesai setelah memenuhi seluruh kriteria berikut:

1. **Typecheck & Build:** `npm run typecheck` dan `npm run build` di root monorepo lolos tanpa error (`exit code 0`).
2. **Fungsional & Keamanan RBAC:** Teruji untuk *happy path* maupun *edge case* (validasi input tidak valid, isolasi akses antar-RT, HTTP `403` untuk role tidak berwenang, serta validasi status state machine).
3. **Tampilan Mobile PWA:** Tata letak, keterbacaan tipografi, dan ukuran target sentuh (`>= 56px` pada aksi utama) diverifikasi khusus pada tampilan **mobile PWA** (tidak memerlukan pengujian layout desktop untuk halaman dalam aplikasi).
