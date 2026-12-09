import {
  FileText,
  Info,
  Newspaper,
  QrCode,
  Siren,
  Wallet,
} from "lucide-react";
import { DesaAppsLogo } from "@/components/brand/desa-apps-logo";
import { InstallButton } from "@/components/pwa/install-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const FEATURES = [
  {
    title: "Pengajuan Surat Online",
    description:
      "Ajukan surat domisili atau pengantar KTP tanpa antre dan pantau persetujuannya.",
    icon: FileText,
    tileClass: "bg-info text-info-foreground",
  },
  {
    title: "Sirine Darurat Se-RT",
    description:
      "Tahan tombol 3 detik untuk membunyikan alarm di HP dan perangkat sirine rumah se-RT.",
    icon: Siren,
    tileClass: "bg-danger-subtle text-danger-subtle-foreground",
  },
  {
    title: "Transparansi Keuangan",
    description:
      "Pantau saldo dan rincian kas bulanan secara terbuka kapan saja.",
    icon: Wallet,
    tileClass: "bg-success text-success-foreground",
  },
  {
    title: "Berita & Pengaduan",
    description:
      "Baca pengumuman resmi pengurus dan kirim pengaduan warga ke RT atau RW.",
    icon: Newspaper,
    tileClass: "bg-info text-info-foreground",
  },
] as const;

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:h-16 sm:px-6 lg:px-10 xl:px-12">
          <DesaAppsLogo size={32} responsive />

          <nav
            aria-label="Navigasi landing page"
            className="hidden items-center gap-6 text-[13px] font-medium text-muted-foreground md:flex lg:gap-8 lg:text-sm"
          >
            <a href="#tentang" className="transition-colors hover:text-foreground">
              Tentang
            </a>
            <a href="#fitur" className="transition-colors hover:text-foreground">
              Fitur Utama
            </a>
            <a
              href="#cara-pasang"
              className="transition-colors hover:text-foreground"
            >
              Cara Pasang
            </a>
          </nav>

          <div className="flex items-center">
            <div className="sm:hidden">
              <InstallButton label="Unduh" compact />
            </div>
            <div className="hidden sm:block">
              <InstallButton label="Unduh Aplikasi" compact />
            </div>
          </div>
        </div>
      </header>

      <main>
        <section
          id="tentang"
          className="mx-auto grid max-w-[1440px] items-center gap-6 px-4 py-7 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-10 lg:px-10 lg:py-12 xl:grid-cols-[minmax(0,1fr)_320px] xl:px-12"
        >
          <div className="flex flex-col items-start gap-4">
            <Badge variant="info">Portal Resmi Layanan Warga</Badge>
            <h1 className="text-[22px] font-bold leading-[1.2] tracking-tight sm:text-2xl lg:text-[32px] lg:leading-[1.15]">
              Layanan Warga dalam Satu Aplikasi
            </h1>
            <p className="max-w-2xl text-[13px] leading-relaxed text-muted-foreground sm:text-sm lg:text-[15px]">
              Ajukan surat administrasi, aktifkan sirine darurat se-RT, baca
              pengumuman resmi, dan pantau laporan kas RW langsung dari HP Anda.
            </p>
            <div className="w-full sm:w-auto">
              <InstallButton className="w-full sm:w-auto" />
            </div>
            <Alert variant="info" className="max-w-2xl">
              <Info />
              <AlertDescription className="text-xs">
                Akses akun warga (Masuk &amp; Daftar KK) hanya tersedia di dalam
                aplikasi yang sudah terpasang di HP Anda.
              </AlertDescription>
            </Alert>
          </div>

          <Card className="hidden bg-muted text-center lg:flex">
            <CardHeader className="items-center text-center">
              <CardTitle className="text-sm">Pindai untuk Pasang di HP</CardTitle>
              <CardDescription className="text-xs">
                Arahkan kamera HP Anda ke kode QR di bawah ini.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-3">
              <div className="flex size-28 items-center justify-center rounded-2xl border border-info-border bg-background">
                <QrCode className="size-11 text-primary" strokeWidth={1.8} />
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <Badge variant="outline">Android · Chrome</Badge>
                <Badge variant="outline">iPhone · Safari</Badge>
              </div>
            </CardContent>
          </Card>
        </section>

        <section
          id="fitur"
          className="border-y border-border bg-muted py-8 sm:py-10 lg:py-12"
        >
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-12">
            <div className="mb-6 flex flex-col gap-1.5 sm:mb-7 md:items-center md:text-center">
              <h2 className="text-lg font-bold tracking-tight sm:text-xl lg:text-2xl">
                Fitur Utama Aplikasi
              </h2>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Dirancang sederhana, kontras tinggi, dan mudah dipakai oleh
                seluruh warga.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4 lg:gap-5">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Card key={feature.title} className="gap-3 py-4">
                    <CardHeader className="flex-row items-center gap-3 px-4 sm:flex-col sm:items-start">
                      <div
                        className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${feature.tileClass}`}
                      >
                        <Icon className="size-4" strokeWidth={2} />
                      </div>
                      <div className="flex flex-col gap-1">
                        <CardTitle className="text-sm">{feature.title}</CardTitle>
                        <CardDescription className="text-xs leading-relaxed sm:text-[13px]">
                          {feature.description}
                        </CardDescription>
                      </div>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        <section
          id="cara-pasang"
          className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-10 lg:py-12 xl:px-12"
        >
          <div className="mb-6 flex flex-col gap-1.5 sm:mb-7 md:items-center md:text-center">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl lg:text-2xl">
              Cara Memasang di HP (Gratis)
            </h2>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Tanpa perlu mengunduh lewat Play Store atau App Store.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:gap-5">
            <Card className="gap-3 py-5">
              <CardHeader className="px-5">
                <CardTitle className="text-sm sm:text-[15px]">
                  Pengguna Android (Google Chrome)
                </CardTitle>
              </CardHeader>
              <CardContent className="px-5">
                <ol className="flex list-decimal flex-col gap-1.5 pl-4 text-xs leading-relaxed text-foreground/85 sm:text-sm">
                  <li>
                    Buka halaman ini di Google Chrome, lalu ketuk tombol{" "}
                    <strong>Unduh &amp; Pasang Aplikasi</strong>.
                  </li>
                  <li>
                    Ketuk <strong>Pasang (Install)</strong> saat jendela
                    konfirmasi muncul di layar.
                  </li>
                  <li>
                    Buka ikon <strong>Desa Apps</strong> di layar utama untuk
                    masuk atau daftar KK.
                  </li>
                </ol>
              </CardContent>
            </Card>

            <Card className="gap-3 py-5">
              <CardHeader className="px-5">
                <CardTitle className="text-sm sm:text-[15px]">
                  Pengguna iPhone (Safari)
                </CardTitle>
              </CardHeader>
              <CardContent className="px-5">
                <ol className="flex list-decimal flex-col gap-1.5 pl-4 text-xs leading-relaxed text-foreground/85 sm:text-sm">
                  <li>
                    Buka halaman ini menggunakan peramban Safari di iPhone Anda.
                  </li>
                  <li>
                    Ketuk ikon <strong>Bagikan</strong> di bagian bawah layar,
                    lalu pilih <strong>Tambah ke Layar Utama</strong>.
                  </li>
                  <li>
                    Buka aplikasi dari layar utama untuk masuk ke akun keluarga
                    Anda.
                  </li>
                </ol>
              </CardContent>
            </Card>
          </div>

          <Alert variant="info" className="mt-4 sm:mt-5">
            <Info />
            <AlertDescription className="text-xs">
              <strong>Catatan Pengguna iPhone:</strong> Pemberitahuan visual
              sirine tetap masuk saat aplikasi ditutup, namun alarm suara
              berbunyi saat aplikasi terbuka di layar.
            </AlertDescription>
          </Alert>
        </section>
      </main>

      <footer className="border-t border-border bg-muted py-5">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10 xl:px-12">
          <p className="font-semibold text-foreground">
            Desa Apps · Platform Layanan Digital Warga
          </p>
          <p>Butuh bantuan pemasangan? Hubungi Ketua RT setempat.</p>
        </div>
      </footer>
    </div>
  );
}
