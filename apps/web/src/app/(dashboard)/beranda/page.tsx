import Link from "next/link";
import {
  FileText,
  KeyRound,
  Siren,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import { getSafeSession } from "@/lib/rbac";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function BerandaPage() {
  const session = await getSafeSession();
  const displayName = session?.user?.name ?? "Warga";
  const role = session?.user?.role ?? "WARGA";
  const isRtOrRw = role === "RT" || role === "RW";
  const isRw = role === "RW";

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-3">
        <h1 className="text-base font-bold tracking-tight">Beranda</h1>
        <Badge variant="info">{role}</Badge>
      </header>

      <main className="flex flex-col gap-4 px-4 py-4">
        <h2 className="text-sm font-bold tracking-tight">
          Halo, {displayName}
        </h2>

        <Card className="border-danger-subtle-border bg-danger-subtle py-4 text-center">
          <CardContent className="flex flex-col items-center gap-2.5 px-4">
            <div className="flex size-20 items-center justify-center rounded-full border-[3px] border-destructive bg-danger-subtle-border/60">
              <div className="flex size-16 items-center justify-center rounded-full bg-destructive shadow-md">
                <Siren className="size-7 text-white" strokeWidth={2.2} />
              </div>
            </div>
            <CardTitle className="text-sm">Sirine Darurat</CardTitle>
            <CardDescription className="text-xs text-danger-subtle-foreground">
              Tahan tombol 3 detik saat kondisi darurat.
            </CardDescription>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Link href="/surat?ajukan=1" className="block">
            <Card className="h-full py-3.5 transition-colors hover:bg-muted">
              <CardHeader className="gap-2 px-3.5">
                <div className="flex size-9 items-center justify-center rounded-lg bg-info text-info-foreground">
                  <FileText className="size-4" />
                </div>
                <CardTitle className="text-sm">Ajukan Surat</CardTitle>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/keuangan" className="block">
            <Card className="h-full py-3.5 transition-colors hover:bg-muted">
              <CardHeader className="gap-2 px-3.5">
                <div className="flex size-9 items-center justify-center rounded-lg bg-success text-success-foreground">
                  <Wallet className="size-4" />
                </div>
                <CardTitle className="text-sm">Keuangan RW</CardTitle>
              </CardHeader>
            </Card>
          </Link>
        </div>

        {isRtOrRw && (
          <section className="flex flex-col gap-2.5">
            <h3 className="text-sm font-bold">Tugas Pengurus ({role})</h3>
            <div className="grid grid-cols-2 gap-3">
              <Link href="/warga" className="block">
                <Card className="h-full py-3.5 transition-colors hover:bg-muted">
                  <CardHeader className="gap-2 px-3.5">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-info text-info-foreground">
                      <Users className="size-4" />
                    </div>
                    <CardTitle className="text-sm">Persetujuan KK</CardTitle>
                  </CardHeader>
                </Card>
              </Link>

              <Link href="/warga/persetujuan-sandi" className="block">
                <Card className="h-full py-3.5 transition-colors hover:bg-muted">
                  <CardHeader className="gap-2 px-3.5">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-info text-info-foreground">
                      <KeyRound className="size-4" />
                    </div>
                    <CardTitle className="text-sm">Ubah Sandi</CardTitle>
                  </CardHeader>
                </Card>
              </Link>

              {isRw && (
                <Link
                  href="/profil/kelola-pengurus"
                  className="col-span-2 block"
                >
                  <Card className="py-3.5 transition-colors hover:bg-muted">
                    <CardHeader className="flex-row items-center gap-3 px-3.5">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-success text-success-foreground">
                        <UserCog className="size-4" />
                      </div>
                      <CardTitle className="text-sm">
                        Kelola Jabatan Pengurus
                      </CardTitle>
                    </CardHeader>
                  </Card>
                </Link>
              )}
            </div>
          </section>
        )}

        {role === "SEKRETARIS" && (
          <section className="flex flex-col gap-2.5">
            <h3 className="text-sm font-bold">Tugas Pengurus (SEKRETARIS)</h3>
            <Link href="/surat?tab=antrean" className="block">
              <Card className="py-3.5 transition-colors hover:bg-muted">
                <CardHeader className="flex-row items-center gap-3 px-3.5">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-info text-info-foreground">
                    <FileText className="size-4" />
                  </div>
                  <CardTitle className="text-sm">Unggah Surat Selesai</CardTitle>
                </CardHeader>
              </Card>
            </Link>
          </section>
        )}

        {role === "BENDAHARA" && (
          <section className="flex flex-col gap-2.5">
            <h3 className="text-sm font-bold">Tugas Pengurus (BENDAHARA)</h3>
            <Link href="/keuangan/catat" className="block">
              <Card className="py-3.5 transition-colors hover:bg-muted">
                <CardHeader className="flex-row items-center gap-3 px-3.5">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-success text-success-foreground">
                    <Wallet className="size-4" />
                  </div>
                  <CardTitle className="text-sm">Catat Kas RW</CardTitle>
                </CardHeader>
              </Card>
            </Link>
          </section>
        )}
      </main>
    </div>
  );
}
