import Link from "next/link";
import { ArrowLeft, History, Siren } from "lucide-react";
import { formatDateTimeId } from "@/lib/format-surat";
import { requirePageAuth } from "@/lib/rbac";
import { listSireneLogs } from "@/services/sirene.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export default async function SireneRiwayatPage() {
  const actor = await requirePageAuth();
  const logs = await listSireneLogs(actor);
  const isRwWide =
    actor.role === "RW" ||
    actor.role === "SEKRETARIS" ||
    actor.role === "BENDAHARA";

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-border bg-background px-4 py-3">
        <Button asChild variant="ghost" size="icon-sm" aria-label="Kembali">
          <Link href="/beranda">
            <ArrowLeft />
          </Link>
        </Button>
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
          <h1 className="truncate text-base font-bold tracking-tight">
            Riwayat Sirine Darurat
          </h1>
          <Badge variant="outline">
            {isRwWide ? "Seluruh RT" : "Wilayah RT"}
          </Badge>
        </div>
      </header>

      <main className="flex flex-col gap-3 px-4 py-4">
        {logs.length === 0 ? (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <History />
              </EmptyMedia>
              <EmptyTitle className="text-sm">
                Belum ada riwayat sirine
              </EmptyTitle>
              <EmptyDescription className="text-xs">
                Setiap aktivasi sirine darurat akan tercatat di sini beserta nama penekan tombol.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          logs.map((log) => {
            const isActive = log.status === "ACTIVE";
            const rtLabel = `RT ${String(log.rt_nomor).padStart(2, "0")}`;

            return (
              <Card
                key={log.id}
                className={
                  isActive
                    ? "border-danger-subtle-border bg-danger-subtle py-3.5"
                    : "py-3.5"
                }
              >
                <CardHeader className="flex-row items-start justify-between gap-2 px-4">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <Siren
                        className={
                          isActive
                            ? "size-4 text-destructive"
                            : "size-4 text-muted-foreground"
                        }
                      />
                      <CardTitle className="text-sm">
                        {rtLabel} · {log.triggered_by.nama_lengkap}
                      </CardTitle>
                    </div>
                    <CardDescription className="text-xs">
                      Dinyalakan: {formatDateTimeId(log.triggered_at)}
                    </CardDescription>
                  </div>
                  <Badge variant={isActive ? "danger" : "success"}>
                    {isActive ? "Aktif" : "Dimatikan"}
                  </Badge>
                </CardHeader>

                {!isActive && log.deactivated_at && (
                  <CardContent className="border-t border-border/60 px-4 pt-2.5 text-xs text-muted-foreground">
                    Dimatikan oleh{" "}
                    <strong className="text-foreground">
                      {log.deactivated_by?.nama_lengkap ?? "Pengurus/Warga"}
                    </strong>{" "}
                    · {formatDateTimeId(log.deactivated_at)}
                  </CardContent>
                )}
              </Card>
            );
          })
        )}
      </main>
    </div>
  );
}
