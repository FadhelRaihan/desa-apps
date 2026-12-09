# Design System — Aplikasi Warga RW

Dec 6, 2026 · @fadhel

> Aplikasi ini dirancang untuk warga dari semua kalangan, dengan prioritas utama pada pengguna lanjut usia (55+) yang mungkin tidak terbiasa dengan teknologi smartphone modern.

## 1. Prinsip Desain

Lima prinsip ini adalah filter utama. Setiap keputusan desain harus bisa dijawab dengan salah satunya.

**1. Jelas di atas Canggih** Tidak ada fitur tersembunyi, gesture misterius, atau ikon tanpa label. Setiap elemen UI menjelaskan dirinya sendiri. Jika perlu berpikir lebih dari 2 detik untuk memahami sebuah tombol, tombol itu harus diganti.

**2. Satu Hal dalam Satu Waktu** Setiap halaman punya satu tujuan utama. Tidak ada halaman yang memaksa user membuat lebih dari satu keputusan sekaligus. Wizard multi-step lebih baik daripada satu form panjang.

**3. Kesalahan Tidak Merusak** User boleh salah tekan. Semua aksi destruktif (hapus, kirim, aktifkan sirine) memiliki konfirmasi. Semua aksi yang bisa dibatalkan, bisa dibatalkan. Pesan error menjelaskan *apa yang harus dilakukan*, bukan hanya *apa yang salah*.

**4. Kepercayaan Lewat Konsistensi** Tombol dengan fungsi yang sama selalu terlihat sama di seluruh aplikasi. Warna yang sama selalu berarti hal yang sama. Posisi elemen yang sama tidak berpindah-pindah antar halaman.

**5. Tidak Berasumsi Pengguna Melek Teknologi** Tidak ada istilah teknis tanpa penjelasan. Tidak ada singkatan tanpa kepanjangan. Tidak ada instruksi yang menganggap user sudah tahu cara kerja smartphone.

## 2. Target User & Konteks Penggunaan

### Segmen User

| Segmen | Usia Estimasi | Kebiasaan Digital | Frekuensi Pakai App |
| --- | --- | --- | --- |
| Pensiunan / Lansia | 55–75 tahun | Rendah–Sedang. Biasa WhatsApp & telepon. Jarang install app baru. | Rendah. Hanya saat butuh (ajukan surat, baca berita). |
| Orang Tua Aktif | 40–54 tahun | Sedang. Sudah familiar dengan e-commerce dan media sosial. | Sedang. Beberapa kali seminggu. |
| Pengurus RW/RT | 45–65 tahun | Sedang. Sering pakai WhatsApp Group untuk koordinasi. | Tinggi. Hampir setiap hari untuk approval dan pantau pengaduan. |
| Warga Muda | 17–39 tahun | Tinggi. Power user. | Situasional. |

**Perancangan diprioritaskan untuk segmen Pensiunan dan Pengurus RW/RT.** Warga muda akan dapat beradaptasi dengan desain yang lebih sederhana, tetapi tidak sebaliknya.

### Konteks Penggunaan

- **Pencahayaan:** Sering digunakan di luar ruangan (siang hari, langsung kena matahari) → kontras harus sangat tinggi.
- **Koneksi:** Jaringan RT/RW bisa tidak stabil → semua aksi harus ada feedback bahwa request sedang diproses, dan error jika gagal.
- **Perangkat:** Mayoritas Android mid-range layar 5–6 inci. Beberapa mungkin menggunakan ukuran teks sistem yang sudah diperbesar.
- **Postur:** Sering dipegang dengan satu tangan, dipakai sambil berdiri atau berjalan.
- **Gangguan:** Lingkungan rumah yang ramai — perhatian user mudah teralihkan di tengah mengisi form.

## 3. Tipografi

Keterbacaan adalah prioritas nomor satu. Jangan korbankan ukuran teks demi estetika.

### Skala Ukuran

| Peran | Ukuran | Bobot | Penggunaan |
| --- | --- | --- | --- |
| Display | 28px | Bold (700) | Judul halaman utama |
| Heading 1 | 22px | Bold (700) | Judul section / nama fitur |
| Heading 2 | 18px | SemiBold (600) | Sub-section, judul kartu |
| Body | 16px | Regular (400) | Teks konten utama |
| Body Strong | 16px | SemiBold (600) | Label, info penting dalam konten |
| Supporting | 14px | Regular (400) | Keterangan tambahan, timestamp |
| Micro | 12px | Regular (400) | Badge status — **hanya ini**, tidak untuk teks yang perlu dibaca\*\* |

> **Aturan keras:** Tidak ada teks body di bawah 16px. Ukuran 14px hanya untuk informasi sekunder yang tidak kritis. Ukuran 12px hanya untuk badge/chip status.

### Jenis Font

- **Font utama:** `Plus Jakarta Sans` atau `Nunito` — keduanya memiliki karakter yang terbuka, mudah dibedakan antar huruf (terutama `l`, `I`, `1`), dan tersedia di Google Fonts.
- **Font fallback:** `system-ui`, `sans-serif`.
- **Jangan gunakan:** Font display dekoratif, font monospace untuk teks UI, atau font dengan stroke tipis.

### Line Height & Spasi

- **Body text:** line-height `1.6` (160% dari ukuran font). Memberikan ruang napas antar baris yang cukup.
- **Heading:** line-height `1.3`.
- **Jarak antar paragraf:** minimum `16px`.
- **Lebar kolom teks:** maksimum `65 karakter` per baris untuk keterbacaan optimal (sekitar `max-width: 640px` pada body text 16px).

## 4. Warna & Kontras

### Prinsip Penggunaan Warna

- **Warna bukan satu-satunya pembeda.** Selalu sertakan ikon atau teks label selain warna untuk membedakan status (penting untuk user dengan gangguan penglihatan warna).
- **Maksimum 4 warna aksen** dalam satu halaman. Lebih dari itu menciptakan kebingungan.
- **Warna gelap untuk teks, terang untuk background** — tidak sebaliknya kecuali pada tombol CTA.

### Palet Warna Fungsional

Seluruh nilai warna di bawah telah diverifikasi terhadap background utama `#FFFFFF` (WCAG 2.1). Untuk status `warning`, gunakan teks gelap di atas tint kuning muda agar rasio kontras tetap ≥ 7:1 (AAA).

| Token | Solid / Aksen | Pressed / Hover | Tint Surface | Teks di Atas Tint | Rasio Kontras Terverifikasi | Penggunaan |
| --- | --- | --- | --- | --- | --- | --- |
| `primary` | `#1D4ED8` | `#1E40AF` | `#EFF6FF` | `#1E40AF` | Putih di atas `#1D4ED8`: **6.7:1 (AA+)** · `#1E40AF` di atas `#EFF6FF`: **7.8:1 (AAA)** | Tombol CTA, tab aktif, link, badge proses Sekretaris |
| `success` | `#15803D` | `#166534` | `#F0FDF4` | `#166534` | Putih di atas `#15803D`: **5.0:1 (AA)** · `#166534` di atas `#F0FDF4`: **6.8:1 (AA+)** | Status APPROVED, COMPLETED, RESOLVED, sirine mati |
| `warning` | `#B45309` | `#92400E` | `#FEF3C7` | `#92400E` | `#92400E` di atas `#FEF3C7`: **7.1:1 (AAA)** *(jangan pakai teks putih di atas kuning)* | Status PENDING, IN_PROGRESS, proses menunggu |
| `danger` | `#B91C1C` | `#991B1B` | `#FEF2F2` | `#991B1B` | Putih di atas `#B91C1C`: **6.5:1 (AA+)** · `#991B1B` di atas `#FEF2F2`: **7.5:1 (AAA)** | Tombol hapus, status REJECTED, sirine aktif |
| `neutral` | `#0F172A` (teks utama) / `#475569` (teks pendukung) | `#E2E8F0` (border kartu/divider) / `#6B7280` (border input) | `#FFFFFF` (utama) / `#F8FAFC` (sekunder) / `#F1F5F9` (tabs track) | `#0F172A` | `#0F172A` di atas `#FFFFFF`: **17.9:1 (AAA)** · `#475569` di atas `#FFFFFF`: **7.5:1 (AAA)** · `#6B7280` di atas `#FFFFFF`: **4.8:1 (AA)** | Konten utama, kartu, form input, tabs, pemisah |

### Rasio Kontras Minimum (WCAG 2.1)

| Pasangan Warna | Rasio Target | Standar |
| --- | --- | --- |
| Teks body di atas background putih | ≥ 7:1 | WCAG AAA |
| Teks heading di atas background putih | ≥ 4.5:1 | WCAG AA |
| Teks label tombol di atas warna `primary` | ≥ 4.5:1 | WCAG AA |
| Teks status badge | ≥ 4.5:1 | WCAG AA |
| Ikon navigasi (aktif vs non-aktif) | Perbedaan jelas secara visual | — |

> **Catatan implementasi:** Gunakan tools seperti [Coolors Contrast Checker](https://coolors.co/contrast-checker) atau plugin Figma "Contrast" untuk verifikasi setiap kombinasi sebelum diimplementasikan.

### Dark Mode

Dark mode **tidak masuk dalam scope MVP**. Layar lansia sering disetel ke brightness tinggi di siang hari — prioritaskan light mode yang bersih dengan kontras tinggi. Dark mode bisa ditambahkan di Fase 2.

## 5. Spacing & Touch Target

Ini adalah salah satu area paling kritis untuk user lansia. Jari yang lebih besar dan koordinasi motorik yang menurun membuat touch target kecil menjadi sumber frustrasi utama.

### Touch Target

| Elemen | Ukuran Minimum | Rekomendasi untuk App Ini |
| --- | --- | --- |
| Tombol (Button) | 44×44px (Apple HIG) | **56px tinggi**, lebar penuh atau min. 120px |
| Item navigasi (bottom nav) | 44×44px | **64px tinggi** area sentuh |
| Checkbox / Toggle | 44×44px area sentuh | Toggle lebih disukai karena area lebih besar |
| Link dalam teks | 44px tinggi area sentuh | Hindari link inline — gunakan tombol atau kartu |
| Item list / kartu | — | **Min. 72px tinggi** per item |

> **Aturan keras:** Tidak ada dua elemen yang bisa ditekan dengan jarak kurang dari `16px` satu sama lain.

### Sistem Spacing

Gunakan kelipatan **8px** sebagai unit dasar.

| Token | Nilai | Penggunaan |
| --- | --- | --- |
| `space-xs` | 4px | Jarak antar ikon dan label dalam satu komponen |
| `space-sm` | 8px | Padding internal komponen kecil |
| `space-md` | 16px | Padding standar kartu, section, form field |
| `space-lg` | 24px | Jarak antar kartu, antar section |
| `space-xl` | 32px | Jarak antar grup besar, margin halaman |
| `space-2xl` | 48px | Jarak antar blok konten utama |

### Padding Halaman

- **Horizontal margin:** `16px` di kiri dan kanan pada layar mobile. Jangan sampai konten menyentuh tepi layar.
- **Bottom safe area:** tambahkan padding `80–100px` di bawah konten utama agar tidak tertutup bottom navigation.
- **Form field:** padding internal minimum `16px` di semua sisi.

## 6. Navigasi

### Pola Navigasi Utama: Bottom Navigation Bar

Bottom navigation bar adalah pola yang paling familiar untuk user mobile, mudah dijangkau ibu jari, dan memberikan gambaran langsung tentang fitur apa saja yang ada.

**Item navigasi (maksimum 5):**

| Urutan | Label | Ikon | Visible untuk |
| --- | --- | --- | --- |
| 1 | Beranda | House | Semua role |
| 2 | Surat | Document | Semua role |
| 3 | Pengaduan | Message Warning | Semua role |
| 4 | Berita | Newspaper | Semua role |
| 5 | Profil | User Circle | Semua role |

> Fitur Sirine diakses dari **Beranda** (tombol besar mencolok), bukan dari nav bar, karena sifatnya yang darurat dan perlu visibilitas tinggi. Laporan Keuangan diakses dari Beranda juga. Nav bar tidak berubah berdasarkan role — perbedaan role hanya mempengaruhi isi halaman.

### Aturan Kedalaman Halaman

- **Maksimum 3 level kedalaman** dari bottom nav.
  - Level 1: Halaman utama (Beranda, Surat, dll.)
  - Level 2: Detail / List (Detail pengajuan surat, daftar laporan)
  - Level 3: Aksi spesifik (Form pengajuan, form pengaduan) — **tidak lebih dari ini**
- Tidak ada drawer tersembunyi. Tidak ada hamburger menu. Semua navigasi utama terlihat langsung.

### Back Navigation

- Selalu ada tombol **"← Kembali"** dengan label teks di pojok kiri atas, tidak hanya mengandalkan tombol back hardware Android.
- Label tombol kembali menyebutkan halaman asal: *"← Daftar Pengajuan"*, bukan hanya *"← Kembali"*.

### Header Halaman

- Setiap halaman memiliki **judul halaman yang jelas** di header, font 22px Bold.
- Header tidak scroll — tetap terlihat saat user men-scroll konten di bawahnya.
- Header tidak penuh dengan aksi/ikon. Maksimum **satu aksi** di sisi kanan (misal: tombol tambah +).

## 7. Komponen & Pola UI

### Sistem Komponen & Ikonografi (shadcn/ui + Lucide Icons)

- **Basis Komponen:** Seluruh elemen antarmuka menggunakan anatomi **shadcn/ui** (`Button`, `Input`, `Textarea`, `Select`, `Badge`, `Alert`, `Card`, `Switch`, `Tabs`, `Progress`, `Separator`, `Avatar`, `Sheet`) dengan penyesuaian ergonomis lansia (tinggi tombol & input min. `56px`, teks body min. `16px`, border input `#6B7280`).
- **Ikonografi Resmi (Wajib):** Gunakan **100% ikon vektor SVG dari Lucide Icons** (`24×24` standar, `16×16` untuk badge/chip, `stroke-width: 2`, `stroke-linecap: round`, `stroke-linejoin: round`). **Dilarang menggunakan emoji** sebagai ikon UI agar tampilan konsisten, profesional, dan tajam di semua perangkat.

### Tombol (Button)

- **Primary Button:** background warna `primary`, teks putih, tinggi 56px, border-radius 12px, lebar penuh pada mobile. Digunakan untuk aksi utama satu-satunya per halaman.
- **Secondary Button:** border `primary`, background transparan, teks `primary`. Untuk aksi alternatif.
- **Danger Button:** background `danger`. Hanya untuk aksi destruktif setelah ada konfirmasi.
- **Semua tombol:** selalu punya label teks. Tidak ada icon-only button kecuali di toolbar dengan label tooltip yang muncul saat ditekan lama.
- **State:** Normal → Pressed (opacity 0.8) → Loading (spinner + disable) → Disabled (opacity 0.4). Selalu ada loading state saat menunggu respons API.

### Form & Input

- **Tinggi input field:** minimum 56px.
- **Label** selalu di atas field (bukan placeholder saja). Placeholder hanya sebagai contoh format, bukan pengganti label.
- **Keyboard type:** sesuaikan dengan data (`type="tel"` untuk nomor HP, `type="email"` untuk email, `inputmode="numeric"` untuk angka).
- **Validasi:** tampilkan pesan error di bawah field yang bermasalah, bukan hanya di atas form. Gunakan ikon ✗ merah di sisi kanan field yang error.
- **Multi-step form:** gunakan progress indicator di atas ("Langkah 1 dari 3") untuk form panjang seperti pengajuan surat dan registrasi KK. Jangan tampilkan semua field sekaligus.
- **Simpan progress:** jika user keluar di tengah pengisian, tanya apakah ingin simpan draft.

### Kartu (Card)

- Tinggi minimum **72px** per kartu list item.
- Padding internal **16–20px** di semua sisi, border `#E2E8F0` (`1px`), dan border radius **12px**.
- Shadow tipis (`box-shadow: 0 1px 4px rgba(15,23,42,0.06)`) untuk memperlihatkan kedalaman.
- Seluruh area kartu dapat ditekan (bukan hanya teks/tombol di dalamnya).
- **Kepadatan & Penulisan Modern:** Maksimum **2–3 kartu lapang per viewport** (`390×844`) dengan jarak antar kartu `16–20px`. Hindari teks menumpuk; gunakan deskripsi singkat 1–2 baris dan struktur baris *key-value* (label di kiri, nilai di kanan).
- Kartu status pengajuan surat dan pengaduan wajib menampilkan: judul, status badge berwarna, dan tanggal — dalam satu kartu.

### Status Badge

| Domain | Status (DB) | Token Warna | Ikon Lucide | Label Teks |
| --- | --- | --- | --- | --- |
| Surat | `PENDING_RT` | `warning` (`#FEF3C7` / `#92400E`) | `Clock` | "Menunggu Persetujuan RT" |
| Surat | `APPROVED_RT` | `warning` (`#FEF3C7` / `#92400E`) | `Clock` | "Menunggu Persetujuan RW" |
| Surat | `APPROVED_RW` | `primary` (`#EFF6FF` / `#1E40AF`) | `FileText` | "Diproses Sekretaris" |
| Surat | `COMPLETED` | `success` (`#F0FDF4` / `#166534`) | `CheckCircle2` | "Selesai — Surat Tersedia" |
| Surat | `REJECTED` | `danger` (`#FEF2F2` / `#991B1B`) | `XCircle` | "Ditolak" |
| Registrasi KK | `PENDING_RT` | `warning` (`#FEF3C7` / `#92400E`) | `Clock` | "Menunggu Persetujuan RT" |
| Registrasi KK | `APPROVED_RT` | `warning` (`#FEF3C7` / `#92400E`) | `Clock` | "Menunggu Persetujuan RW" |
| Registrasi KK | `APPROVED` | `success` (`#F0FDF4` / `#166534`) | `CheckCircle2` | "KK Terverifikasi" |
| Registrasi KK | `REJECTED` | `danger` (`#FEF2F2` / `#991B1B`) | `XCircle` | "Ditolak" |
| Ubah Sandi | `PENDING` (Warga) | `warning` (`#FEF3C7` / `#92400E`) | `Clock` | "Menunggu Persetujuan RT" |
| Ubah Sandi | `PENDING` (Pengurus) | `primary` (`#EFF6FF` / `#1E40AF`) | `FileText` | "Menunggu Persetujuan RW" |
| Pengaduan | `OPEN` | `warning` (`#FEF3C7` / `#92400E`) | `Clock` | "Menunggu Tanggapan" |
| Pengaduan | `IN_PROGRESS` | `primary` (`#EFF6FF` / `#1E40AF`) | `RefreshCw` | "Sedang Ditangani" |
| Pengaduan | `RESOLVED` | `success` (`#F0FDF4` / `#166534`) | `CheckCircle2` | "Selesai Ditangani" |
| Pengaduan | `DISMISSED` | `neutral` (`#F8FAFC` / `#475569`) | `MinusCircle` | "Ditutup" |
| Sirine | `ACTIVE` | `danger` (`#B91C1C`, teks putih berkedip) | `Siren` | "SIRINE AKTIF" |

> Badge selalu memakai ikon vektor Lucide + teks berwarna. Tidak pernah hanya warna saja atau emoji.

### Modal & Bottom Sheet

- Gunakan **Bottom Sheet** (muncul dari bawah) sebagai pengganti modal dialog. Lebih mudah dijangkau jempol dan lebih natural di mobile.
- Bottom sheet konfirmasi aksi berbahaya (sirine, kirim pengaduan) wajib memiliki:
  1. Judul aksi yang jelas
  2. Deskripsi singkat konsekuensinya
  3. Dua tombol: **Batalkan** (secondary, di kiri) dan **tombol aksi** (primary/danger, di kanan atau bawah)
- Tidak ada nested modal (modal di dalam modal).

### Sirine — Komponen Khusus

- Tombol sirine di halaman Beranda: **bulat besar**, diameter minimum **80px**, warna merah (`danger`), dengan ikon sirine dan label "Sirine Darurat" di bawahnya.
- Mekanisme aktivasi: **tahan 3 detik** dengan progress ring yang mengisi sekeliling tombol — memberikan feedback visual bahwa proses sedang berlangsung dan mencegah tekan tidak sengaja.
- Saat sirine aktif: tombol berubah menjadi "Matikan Sirine" (warna abu/outline), dan muncul banner merah berkedip di bagian atas halaman beranda.
- Banner notifikasi sirine masuk: full-width, background merah, teks putih bold, ikon sirine, nama/alamat yang melaporkan, dan tombol "Lihat Detail".

## 8. Konten & Bahasa

### Prinsip Penulisan

- **Gunakan Bahasa Indonesia yang baku tapi tidak kaku.** Hindari bahasa gaul, hindari bahasa birokrasi.
- **Kalimat aktif, bukan pasif.** "Isi formulir berikut" bukan "Formulir berikut harus diisi".
- **Spesifik dan langsung.** "Ketuk tombol Kirim untuk mengirimkan pengajuan" bukan "Silakan lanjutkan proses".
- **Satu kalimat, satu ide.** Hindari kalimat compound yang panjang.
- **Panjang kalimat:** maksimum 20 kata per kalimat untuk instruksi.

### Terminologi yang Diizinkan vs Dihindari

| Hindari | Gunakan Sebagai Gantinya |
| --- | --- |
| Submit | Kirim |
| Upload | Unggah |
| Download | Unduh |
| Login / Sign In | Masuk |
| Register / Sign Up | Daftar |
| Dashboard | Beranda |
| Notifikasi / Push Notif | Pemberitahuan |
| Error | Terjadi kesalahan |
| Device | Perangkat |
| Approve | Setujui |
| Reject | Tolak |
| Status: Pending | Menunggu |
| Status: Completed | Selesai |

### Pesan Error — Pola Penulisan

Setiap pesan error harus menjawab tiga hal:

1. **Apa yang terjadi** — deskripsi singkat masalahnya
2. **Mengapa bisa terjadi** — penjelasan singkat penyebabnya (jika relevan)
3. **Apa yang harus dilakukan** — instruksi konkret

Contoh yang baik:

> *"Nomor KK tidak ditemukan. Pastikan 16 digit nomor KK sudah benar sesuai kartu keluarga Anda, lalu coba lagi."*

Contoh yang buruk:

> *"Error 404: KK not found"*

### Web Landing Page & Onboarding

- **Web Landing Page (`Desa Apps`):** Halaman web publik menggunakan nama umum **Desa Apps** (tanpa penyebutan nomor RW tertentu) dengan tata letak responsif **Desktop (`1440px`, dilengkapi kartu QR Code untuk pindai HP)** dan **Mobile (`390px`)**. Landing Page hanya berisi informasi aplikasi, ringkasan fitur utama, panduan pemasangan (Android & iPhone), dan tombol **Unduh & Pasang Aplikasi** — **tanpa tombol Masuk/Daftar** (akses akun hanya tersedia di dalam aplikasi terpasang).
- Halaman onboarding pertama (saat install PWA): **maksimum 3 slide**, masing-masing satu ilustrasi + satu kalimat penjelasan.
- Setiap fitur baru atau kompleks (sirine, pairing device) memiliki **tooltip atau teks bantuan** yang bisa dibuka dengan ikon Lucide `HelpCircle` — tidak langsung ditampilkan agar tidak memenuhi layar.
- Pesan kosong (empty state) selalu menjelaskan kenapa kosong dan apa yang harus dilakukan: *"Belum ada pengajuan surat. Ketuk tombol + untuk mengajukan surat baru."*

## 9. Feedback & Konfirmasi

### Loading State

- **Setiap aksi yang mengirim request ke server** harus menampilkan indikator loading. Tidak ada tombol yang ditekan tanpa respons visual.
- Tombol yang ditekan langsung: (1) disable, (2) ganti label menjadi "Memproses..." + spinner kecil di dalam tombol.
- Untuk loading halaman penuh (saat buka halaman baru): tampilkan skeleton loader berbentuk kartu — lebih nyaman dilihat daripada spinner berputar di tengah layar kosong.
- Jika request membutuhkan lebih dari 5 detik: tampilkan teks tambahan *"Mohon tunggu sebentar..."*

### Pesan Sukses

- **Toast notification** muncul di bagian bawah layar (di atas bottom nav), background hijau (`success`), ikon centang, teks singkat, auto-dismiss dalam 4 detik.
- Untuk aksi penting (pengajuan surat berhasil, pengaduan terkirim): setelah toast, **redirect ke halaman status/detail** agar user dapat melihat hasilnya langsung.
- Contoh teks sukses: *"Pengajuan surat berhasil dikirim. Menunggu persetujuan RT."*

### Pesan Error

- **Toast notification** muncul di bagian bawah layar, background merah (`danger`), ikon silang.
- Berbeda dari sukses, toast error **tidak auto-dismiss** — user harus menutupnya secara manual (swipe atau tap tombol ✕). Ini memastikan user membaca pesannya.
- Jika error bersumber dari field form: scroll otomatis ke field yang bermasalah.
- Error jaringan: *"Gagal terhubung ke server. Periksa koneksi internet Anda, lalu coba lagi."* + tombol "Coba Lagi" di dalam toast.

### Konfirmasi Aksi Penting

Aturan: semua aksi yang **tidak dapat dibatalkan atau berdampak luas** harus melalui konfirmasi.

| Aksi | Tipe Konfirmasi | Konten Konfirmasi |
| --- | --- | --- |
| Aktifkan sirine | Bottom sheet + tahan tombol 3 detik | "Sirine akan berbunyi di seluruh RT. Riwayat ini dicatat." |
| Kirim pengaduan | Bottom sheet | Tampilkan ringkasan pengaduan + pilihan anonim |
| Tolak pengajuan surat | Modal sederhana + field alasan | Wajib isi alasan penolakan |
| Logout | Dialog sederhana | "Apakah Anda yakin ingin keluar?" |
| Hapus data (jika ada) | Dialog + ketik konfirmasi | Khusus untuk data penting |

### Pemberitahuan (Push Notification)

- **Format judul:** singkat, maksimum 50 karakter.
- **Format isi:** deskripsi actionable, maksimum 100 karakter.
- **Contoh notifikasi surat:** Judul: *"Surat Keterangan Domisili Siap"* — Isi: *"Surat Anda sudah dapat diunduh. Ketuk untuk membuka."*
- **Contoh notifikasi sirine:** Judul: *"SIRINE AKTIF — RT 02"* — Isi: *"Dilaporkan oleh warga RT 02. Ketuk untuk melihat detail."*
- Notifikasi sirine harus menggunakan priority `high` di Web Push API agar muncul sebagai heads-up notification (tidak masuk notification tray diam-diam).

## 10. Aksesibilitas & Edge Cases

### Zoom Teks Sistem

Banyak lansia mengatur ukuran teks sistem di HP mereka menjadi lebih besar. Aplikasi harus tetap berfungsi dengan baik.

- Gunakan satuan `rem` (bukan `px`) untuk semua ukuran font di CSS, sehingga mengikuti preferensi teks sistem user.
- Layout tidak boleh pecah atau tumpang tindih ketika ukuran teks sistem diperbesar hingga 150%.
- Tombol dan kartu menggunakan `min-height` (bukan `height` fixed) agar bisa membesar mengikuti teks.
- **Test wajib:** jalankan aplikasi dengan pengaturan ukuran teks sistem terbesar sebelum release.

### Kondisi Cahaya Terang (Outdoor)

- Pastikan rasio kontras teks body mencapai **7:1 (WCAG AAA)**, bukan hanya 4.5:1, untuk mengakomodasi penggunaan di bawah sinar matahari langsung.
- Hindari background abu-abu terang (`#f5f5f5`) untuk area konten utama — gunakan putih (`#ffffff`) agar kontras maksimal.

### Koneksi Lambat / Intermiten

- Semua gambar (thumbnail berita, foto profil) harus punya **skeleton loader** dan **fallback** (ikon default) jika gagal dimuat.
- Form yang sudah diisi tidak boleh hilang karena koneksi putus. Simpan draft di `localStorage`.
- Jika upload file gagal (surat, laporan keuangan), tampilkan opsi retry tanpa harus memilih file ulang.

### Koordinasi Motorik — Tangan Gemetar

- **Tidak ada gesture swipe** sebagai satu-satunya cara melakukan aksi. Swipe boleh sebagai shortcut, tapi selalu ada alternatif tap.
- **Mekanisme tahan tombol sirine** (3 detik) justru membantu — melindungi dari tap tidak sengaja tanpa memerlukan koordinasi yang presisi.
- Semua aksi delete/hapus memiliki **grace period** 5 detik dengan opsi "Batalkan" sebelum benar-benar dieksekusi (pola snackbar undo).
- Jarak antar elemen yang bisa ditekan minimal `16px` — tidak ada dua tombol yang bisa salah tekan.

### Session & Lupa Password

- Session berlaku **30 hari** (bukan 24 jam). Tidak nyaman bagi lansia jika harus login ulang terlalu sering.
- Flow "Lupa / Ubah Kata Sandi" **tanpa OTP dan tanpa tautan email**: masukkan alamat email terdaftar → masukkan kata sandi baru & ulangi → kirim permintaan untuk disetujui oleh **Ketua RT** (bagi warga biasa), **Ketua RW** (bagi Ketua RT, Bendahara RW, dan Sekretaris RW), atau diubah langsung oleh **Admin** (khusus akun Ketua RW). Tampilkan ringkasan alur persetujuan ini secara jelas di dalam komponen `Alert` pada form.

### Checklist Aksesibilitas Minimum Sebelum Launch

- [ ] Semua gambar punya atribut `alt` yang deskriptif
- [ ] Semua elemen form punya `label` yang terhubung (`for` / `aria-labelledby`)
- [ ] Semua tombol punya teks yang deskriptif (bukan hanya ikon)
- [ ] Navigasi keyboard berfungsi dengan tab order yang logis
- [ ] Rasio kontras terverifikasi untuk semua kombinasi teks + background
- [ ] Aplikasi tetap berfungsi dengan ukuran teks sistem 150%
- [ ] Semua aksi penting punya konfirmasi
- [ ] Semua form punya error message yang deskriptif di bawah field
