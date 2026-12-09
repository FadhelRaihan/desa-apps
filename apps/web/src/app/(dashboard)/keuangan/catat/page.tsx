import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageRoles } from "@/lib/rbac";
import { getLaporanKeuangan } from "@/services/keuangan.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KeuanganCatatClient } from "@/components/keuangan/keuangan-catat-client";

export default async function KeuanganCatatPage() {
  const actor = await requirePageRoles(["BENDAHARA"]);
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const yearOptions = [
    currentYear - 2,
    currentYear - 1,
    currentYear,
    currentYear + 1,
  ];

  const initialData = await getLaporanKeuangan(currentMonth, currentYear);

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-3">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon-sm">
            <Link href="/keuangan" aria-label="Kembali ke Keuangan RW">
              <ArrowLeft />
            </Link>
          </Button>
          <h1 className="text-base font-bold tracking-tight">Catat Kas RW</h1>
        </div>
        <Badge variant="info">{actor.role}</Badge>
      </header>

      <main className="px-4 py-4">
        <KeuanganCatatClient
          initialData={initialData}
          yearOptions={yearOptions}
        />
      </main>
    </div>
  );
}
