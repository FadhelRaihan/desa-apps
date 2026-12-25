import Link from "next/link";
import {
  FileText,
  KeyRound,
  MapPin,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import { getSafeSession } from "@/lib/rbac";
import { isSireneManager } from "@/lib/validators/sirene";
import {
  getRtSireneHealthSummary,
  listMyKkSireneDevices,
} from "@/services/sirene.service";
import { MyHomeSireneCard } from "@/components/sirene/my-home-sirene-card";
import { SireneTriggerCard } from "@/components/sirene/sirene-trigger-card";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function BerandaPage() {
  const session = await getSafeSession();
  const displayName = session?.user?.name ?? "Warga";
  const role = session?.user?.role ?? "WARGA";
  const isRtOrRw = role === "RT" || role === "RW";
  const isRw = role === "RW";
  const canManageSireneDevices = isSireneManager(role);
  const [myHomeDevices, rtDeviceSummary] = await Promise.all([
    session?.user?.kkId
      ? listMyKkSireneDevices(session.user.kkId)
      : Promise.resolve([]),
    session?.user?.rtId
      ? getRtSireneHealthSummary(session.user.rtId)
      : Promise.resolve({
          totalDevices: 0,
          onlineDevices: 0,
          offlineDevices: 0,
          tuyaConfigured: false,
        }),
  ]);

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

        <SireneTriggerCard
          canManageDevices={canManageSireneDevices}
          deviceSummary={rtDeviceSummary}
        />

        {myHomeDevices.length > 0 && (
          <MyHomeSireneCard devices={myHomeDevices} />
        )}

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
                <>
                  <Link href="/profil/kelola-rt" className="block">
                    <Card className="h-full py-3.5 transition-colors hover:bg-muted">
                      <CardHeader className="gap-2 px-3.5">
                        <div className="flex size-9 items-center justify-center rounded-lg bg-info text-info-foreground">
                          <MapPin className="size-4" />
                        </div>
                        <CardTitle className="text-sm">Kelola RT</CardTitle>
                      </CardHeader>
                    </Card>
                  </Link>

                  <Link href="/profil/kelola-pengurus" className="block">
                    <Card className="h-full py-3.5 transition-colors hover:bg-muted">
                      <CardHeader className="gap-2 px-3.5">
                        <div className="flex size-9 items-center justify-center rounded-lg bg-success text-success-foreground">
                          <UserCog className="size-4" />
                        </div>
                        <CardTitle className="text-sm">
                          Kelola Pengurus
                        </CardTitle>
                      </CardHeader>
                    </Card>
                  </Link>
                </>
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
