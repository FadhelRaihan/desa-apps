# Panduan Pemasangan & Penyambungan Sirine IoT — Desa Apps

Dokumen ini menjadi panduan resmi bagi **Ketua RW**, **Pengurus RW (Sekretaris RW & Bendahara RW)**, serta **Ketua RT** untuk menghubungkan perangkat fisik Smart Breaker (Tuya / BIOTA) ke aplikasi **Desa Apps**.

---

## 1. Gambaran Alur & Hak Akses

- **Cukup 1 Akun Smart Life untuk RW:** Warga biasa **tidak perlu** menginstal aplikasi Smart Life maupun membuat akun Tuya. Seluruh perangkat fisik warga/pos kamling dipasangkan melalui **1 akun Smart Life khusus RW** yang sudah terhubung ke proyek Tuya Cloud.
- **Kendali Setara Seluruh Pengurus:** Peran berikut memiliki hak akses penuh yang sama untuk memuat perangkat dari Tuya Cloud, memetakan perangkat ke RT & Keluarga (KK), menguji nyala/mati alat, serta menghapus pemetaan:
  - **Ketua RW** (`RW`)
  - **Sekretaris RW** (`SEKRETARIS`)
  - **Bendahara RW** (`BENDAHARA`)
  - **Ketua RT** (`RT`)
- **Kontrol Warga Setelah Terhubung:**
  - **Sirine Darurat RT (tahan 3 detik):** seluruh warga di RT terkait dapat menyalakan/mematikan sirine serentak (HP se-RT + Smart Breaker se-RT).
  - **Sirine Rumah Saya:** warga/keluarga yang rumahnya dipasangi Smart Breaker otomatis melihat tombol **Nyalakan / Matikan** khusus untuk perangkat rumahnya sendiri di **Beranda**.

---

## Bagian A — Persiapan Awal (Dilakukan 1 Kali Oleh Admin / Pengurus RW)

> Tahap ini **hanya dilakukan satu kali** saat awal setup sistem. Jika sudah pernah dilakukan, langsung lompat ke **Bagian B**.

### 1. Siapkan 1 Akun Smart Life Khusus RW
1. Unduh aplikasi **Smart Life** (atau **Tuya Smart**) di HP melalui Google Play Store / Apple App Store.
2. Buat **1 akun khusus RW** (misalnya menggunakan email khusus pengurus seperti `sirine.rw@gmail.com`).
3. Pastikan wilayah akun berada di **Indonesia**.
4. Akun Smart Life ini dapat dipakai login oleh pengurus RW atau Ketua RT yang bertugas memasang alat di lapangan.

### 2. Aktifkan Layanan di Tuya Developer Platform
1. Buka https://iot.tuya.com → masuk ke menu **Cloud → Development → pilih proyek (mis. `DesaApps`)**.
2. Pastikan **Data Center** proyek berada di **Singapore Data Center**.
3. Buka tab **Service API** dan pastikan layanan berikut sudah berstatus aktif/tersubscribe:
   - **IoT Core**
   - **Authorization Token Management**
   - **Smart Home Basic Service**
4. Buka tab **Overview**, catat **Access ID** (`TUYA_CLIENT_ID`) dan **Access Secret** (`TUYA_CLIENT_SECRET`).

### 3. Hubungkan Akun Smart Life RW via Scan QR
1. Pada proyek Tuya yang sama, buka tab **Devices → Link App Account → Add App Account**.
2. Pilih **Tuya App Account Authorization** hingga muncul **QR Code** di layar.
3. Di HP pengurus, buka aplikasi **Smart Life** (sudah login akun RW):
   - Masuk ke tab **Me** (pojok kanan bawah).
   - Ketuk ikon **Scan** (pojok kanan atas).
   - Arahkan kamera ke **QR Code** di layar laptop, lalu ketuk **Confirm / Authorize**.

### 4. Konfigurasi `.env` Server Desa Apps
Pastikan variabel berikut terisi di `.env` server (`/opt/desa-apps/.env`):

```env
TUYA_BASE_URL=https://openapi-sg.iotbing.com
TUYA_CLIENT_ID=<Access ID dari tab Overview Tuya>
TUYA_CLIENT_SECRET=<Access Secret dari tab Overview Tuya>
```

*(Variabel `TUYA_REDIRECT_URI` tidak diperlukan pada mode Tuya Cloud ini.)*

---

## Bagian B — SOP Pemasangan Setiap Perangkat Sirine Baru

Lakukan langkah-langkah berikut setiap kali **Ketua RW / Pengurus RW / Ketua RT** memasang Smart Breaker baru di rumah warga atau pos kamling.

### Langkah 1 — Siapkan Listrik & Mode Pairing Alat
1. Pastikan Smart Breaker dan sirine fisik sudah terpasang aman pada jalur listrik lokasi.
2. Pastikan di lokasi tersedia jaringan **Wi-Fi 2.4 GHz** *(sebagian besar Smart Breaker Tuya/BIOTA tidak mendukung Wi-Fi 5 GHz)*.
3. Nyalakan listrik ke Smart Breaker, lalu **tekan dan tahan tombol power fisik pada alat selama ±5 detik** hingga lampu indikator berkedip cepat (*mode pairing*).
   > **Catatan Pengguna BIOTA Smart Home:** Jika perangkat bermerek **BIOTA**, cukup lakukan reset ±5 detik di atas lalu tambahkan langsung ke aplikasi **Smart Life** (tidak perlu memakai aplikasi BIOTA lagi).

### Langkah 2 — Sambungkan Perangkat ke Wi-Fi Lewat Smart Life (Akun RW)
1. Di HP pengurus, aktifkan **Bluetooth** dan **Lokasi (GPS)**, lalu pastikan HP terhubung ke **Wi-Fi 2.4 GHz** lokasi tersebut.
2. Buka aplikasi **Smart Life** (login dengan akun RW).
3. Ketuk ikon **`+` (pojok kanan atas) → Add Device**.
4. Tunggu hingga perangkat muncul otomatis *(atau pilih manual: Electrical → Circuit Breaker / Socket Wi-Fi)*.
5. Pilih nama Wi-Fi lokasi warga dan masukkan kata sandi Wi-Fi tersebut, lalu tunggu hingga muncul **Added successfully**.
6. Ubah nama perangkat agar mudah dikenali (contoh: `Sirine RT01 - Pak Budi`), lalu tes nyala/mati 1 kali di Smart Life untuk memastikan koneksi stabil.

### Langkah 3 — Petakan Perangkat ke RT & KK di Aplikasi Desa Apps
1. Buka aplikasi **Desa Apps** lalu masuk menggunakan akun **Ketua RW**, **Sekretaris RW**, **Bendahara RW**, atau **Ketua RT**.
2. Buka menu **Profil → Perangkat Sirine (IoT)** *(atau ketuk tautan **Perangkat IoT** di bawah kartu Sirine pada Beranda)*.
3. Ketuk tombol **Muat Perangkat dari Tuya Cloud**.
4. Pilih perangkat baru yang muncul *(perangkat lama yang sudah dipetakan otomatis disembunyikan agar tidak ganda)*, lalu lengkapi pemetaan:
   - **Perangkat Smart Breaker:** pilih nama perangkat yang baru ditambahkan.
   - **Wilayah RT Lokasi Pemasangan:** pilih RT tujuan.
   - **Keluarga / KK Pemilik Lokasi:** pilih Kepala Keluarga / KK rumah pemasangan (atau KK pos/koordinator RT).
   - **Label Lokasi Sirine:** tulis label yang jelas (contoh: `Sirine Rumah Pak Budi` atau `Sirine Pos Kamling RT 01`).
5. Ketuk **Simpan Pemetaan Perangkat**.

### Langkah 4 — Uji Coba Fisik Perangkat
> Uji coba dari halaman ini hanya menguji relay perangkat Smart Breaker yang dipilih, **tidak** membunyikan alarm ke HP warga se-RT.

1. Pada daftar **Perangkat Terdaftar** di `/profil/sirine`, cari perangkat yang baru disimpan.
2. Ketuk **Tes Nyalakan** → pastikan sirine fisik berbunyi/menyala.
3. Ketuk **Tes Matikan** → pastikan sirine fisik kembali mati.

---

## Bagian C — Cara Penggunaan Setelah Terhubung

1. **Sirine Darurat RT (Seluruh Warga RT):**
   - Di halaman **Beranda**, tahan tombol merah **Sirine Darurat** selama **3 detik** lalu konfirmasi **Ya, Nyalakan Sirine Sekarang**.
   - Semua Smart Breaker yang terpetakan ke RT tersebut menyala serentak, sekaligus membunyikan alarm dan memunculkan layar darurat di HP warga se-RT.
   - Untuk mematikan, ketuk **Matikan Sirine RT** pada layar darurat.
2. **Sirine Rumah Saya (Khusus Pemilik KK Terdaftar):**
   - Warga dalam KK yang sudah dipetakan perangkatnya akan melihat kartu **Sirine Rumah Saya** tepat di bawah kartu Sirine Darurat RT pada halaman **Beranda**.
   - Tombol **Nyalakan** dan **Matikan** di kartu tersebut hanya mengontrol perangkat milik rumahnya sendiri tanpa membunyikan alarm ke warga RT lain.

---

## Bagian D — Pemeliharaan & Troubleshooting

| Situasi | Penyebab Umum | Solusi |
| :--- | :--- | :--- |
| **Perangkat tidak muncul saat klik Muat Perangkat dari Tuya Cloud** | Akun Smart Life belum di-link QR, beda Data Center, atau alat belum selesai pairing | Pastikan QR di **Devices → Link App Account → Tuya App Account Authorization** sudah di-scan oleh akun Smart Life RW dan proyek memakai **Singapore Data Center**. |
| **Gagal menyalakan/mematikan (`permission deny` / trial habis)** | Masa aktif gratis **IoT Core** (1 bulan awal) di Tuya Developer Platform habis | Buka https://iot.tuya.com → **Cloud → Cloud Services → IoT Core → Extend Trial Period** untuk perpanjangan gratis 6 bulan. |
| **Warga mengganti kata sandi Wi-Fi rumah** | Smart Breaker terputus dari Wi-Fi lama | Pengurus ulangi **Bagian B Langkah 1 & 2** di aplikasi Smart Life RW. Jika ID perangkat di Tuya tetap sama, Desa Apps langsung jalan tanpa perlu memetakan ulang; jika ID berubah, hapus data lama di `/profil/sirine` lalu petakan ulang. |
| **Memindahkan alat ke rumah/KK lain** | Perangkat dipindah lokasi | Hapus pemetaan lama perangkat tersebut di `/profil/sirine`, lalu klik **Muat Perangkat dari Tuya Cloud** lagi dan petakan ke RT & KK yang baru. |
