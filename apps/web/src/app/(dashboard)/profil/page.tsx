import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, History, Home, KeyRound, MapPin, Radio, UserCog, Users } from "lucide-react";
import { formatHubungan } from "@/lib/format-warga";
import { decryptPii } from "@/lib/pii";
import { prisma } from "@/lib/prisma";
import { getSafeSession } from "@/lib/rbac";
import { isSireneManager } from "@/lib/validators/sirene";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChangePasswordSheet } from "@/components/profil/change-password-sheet";
import { EditProfileSheet } from "@/components/profil/edit-profile-sheet";
import { LogoutButton } from "@/components/profil/logout-button";

export default async function ProfilPage() {
  const session = await getSafeSession();
  if (!session?.user?.id) {
    redirect("/masuk");
  }

  const [profile, latestPersonalEdit] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        nama_lengkap: true,
        email: true,
        nik: true,
        jenis_kelamin: true,
        tanggal_lahir: true,
        role: true,
        hubungan_kk: true,
        no_hp: true,
        rt: { select: { nomor_rt: true } },
      },
    }),
    prisma.permintaanPerubahanData.findFirst({
      where: {
        target_user_id: session.user.id,
        jenis: "EDIT_PRIBADI",
      },
      orderBy: { created_at: "desc" },
      select: { status: true, rejected_reason: true },
    }),
  ]);

  if (!profile) {
    redirect("/masuk");
  }

  const isRtOrRw = profile.role === "RT" || profile.role === "RW";
  const isRw = profile.role === "RW";
  const canManageSireneDevices = isSireneManager(profile.role);

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-3">
        <h1 className="text-base font-bold tracking-tight">Profil Akun</h1>
        <Badge variant="info">{profile.role}</Badge>
      </header>

      <main className="flex flex-col gap-4 px-4 py-4">
        <Card className="gap-3 py-4">
          <CardHeader className="gap-1 px-4">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="truncate text-sm">
                {profile.nama_lengkap}
              </CardTitle>
              {latestPersonalEdit?.status === "PENDING_RT" && (
                <Badge variant="warning" className="shrink-0">
                  {profile.role === "RT" ? "Edit Menunggu RW" : "Edit Menunggu RT"}
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs">
              RT {String(profile.rt.nomor_rt).padStart(2, "0")} ·{" "}
              {formatHubungan(profile.hubungan_kk)}
            </CardDescription>
          </CardHeader>
          <CardFooter
            className={isRw ? "grid grid-cols-2 gap-2 px-4" : "px-4"}
          >
            <EditProfileSheet
              actorRole={profile.role}
              profile={{
                nama_lengkap: profile.nama_lengkap,
                email: profile.email,
                nik: decryptPii(profile.nik),
                jenis_kelamin: profile.jenis_kelamin,
                tanggal_lahir: profile.tanggal_lahir
                  ? profile.tanggal_lahir.toISOString()
                  : null,
                no_hp: decryptPii(profile.no_hp),
                pendingEditStatus: latestPersonalEdit?.status ?? null,
                pendingEditRejectedReason:
                  latestPersonalEdit?.rejected_reason ?? null,
              }}
            />
            {isRw && <ChangePasswordSheet />}
          </CardFooter>
        </Card>

        <div className="flex flex-col gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Keluarga
          </h2>
          <Link href="/profil/keluarga" className="block">
            <Card className="py-3 transition-colors hover:bg-muted">
              <CardContent className="flex items-center justify-between px-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex size-9 items-center justify-center rounded-lg bg-info text-info-foreground">
                    <Home className="size-4" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold">
                      Data Keluarga (KK)
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {profile.hubungan_kk === "KEPALA_KELUARGA"
                        ? "Kelola anggota, edit KK & akun"
                        : "Lihat daftar anggota KK"}
                    </span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground" />
              </CardContent>
            </Card>
          </Link>
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Sirine &amp; Keamanan
          </h2>
          {canManageSireneDevices && (
            <Link href="/profil/sirine" className="block">
              <Card className="py-3 transition-colors hover:bg-muted">
                <CardContent className="flex items-center justify-between px-3.5">
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-danger-subtle text-destructive">
                      <Radio className="size-4" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold">
                        Perangkat Sirine (IoT)
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Petakan Smart Breaker Tuya ke RT &amp; KK
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </CardContent>
              </Card>
            </Link>
          )}

          <Link href="/sirine/riwayat" className="block">
            <Card className="py-3 transition-colors hover:bg-muted">
              <CardContent className="flex items-center justify-between px-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex size-9 items-center justify-center rounded-lg bg-info text-info-foreground">
                    <History className="size-4" />
                  </div>
                  <span className="text-sm font-semibold">
                    Riwayat Sirine Darurat
                  </span>
                </div>
                <ChevronRight className="size-4 text-muted-foreground" />
              </CardContent>
            </Card>
          </Link>
        </div>

        {isRtOrRw && (
          <div className="flex flex-col gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Menu Pengurus
            </h2>

            <Link href="/warga" className="block">
              <Card className="py-3 transition-colors hover:bg-muted">
                <CardContent className="flex items-center justify-between px-3.5">
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-info text-info-foreground">
                      <Users className="size-4" />
                    </div>
                    <span className="text-sm font-semibold">
                      Persetujuan Warga &amp; KK
                    </span>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </CardContent>
              </Card>
            </Link>

            <Link href="/warga/persetujuan-sandi" className="block">
              <Card className="py-3 transition-colors hover:bg-muted">
                <CardContent className="flex items-center justify-between px-3.5">
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-info text-info-foreground">
                      <KeyRound className="size-4" />
                    </div>
                    <span className="text-sm font-semibold">
                      Persetujuan Ubah Kata Sandi
                    </span>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </CardContent>
              </Card>
            </Link>

            {isRw && (
              <>
                <Link href="/profil/kelola-rt" className="block">
                  <Card className="py-3 transition-colors hover:bg-muted">
                    <CardContent className="flex items-center justify-between px-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 items-center justify-center rounded-lg bg-info text-info-foreground">
                          <MapPin className="size-4" />
                        </div>
                        <span className="text-sm font-semibold">
                          Kelola Wilayah RT
                        </span>
                      </div>
                      <ChevronRight className="size-4 text-muted-foreground" />
                    </CardContent>
                  </Card>
                </Link>

                <Link href="/profil/kelola-pengurus" className="block">
                  <Card className="py-3 transition-colors hover:bg-muted">
                    <CardContent className="flex items-center justify-between px-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 items-center justify-center rounded-lg bg-success text-success-foreground">
                          <UserCog className="size-4" />
                        </div>
                        <span className="text-sm font-semibold">
                          Kelola Jabatan Pengurus
                        </span>
                      </div>
                      <ChevronRight className="size-4 text-muted-foreground" />
                    </CardContent>
                  </Card>
                </Link>
              </>
            )}
          </div>
        )}

        <LogoutButton />
      </main>
    </div>
  );
}
