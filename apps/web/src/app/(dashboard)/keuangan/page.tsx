import Link from "next/link";
import { redirect } from "next/navigation";
import { PlusCircle } from "lucide-react";
import { getSafeSession } from "@/lib/rbac";
import { getLaporanKeuangan } from "@/services/keuangan.service";
import { Button } from "@/components/ui/button";
import { KeuanganClient } from "@/components/keuangan/keuangan-client";

export default async function KeuanganPage() {
  const session = await getSafeSession();
  if (!session?.user?.id) {
    redirect("/masuk");
  }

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
        <h1 className="text-base font-bold tracking-tight">Keuangan RW</h1>
        {session.user.role === "BENDAHARA" && (
          <Button asChild size="sm">
            <Link href="/keuangan/catat">
              <PlusCircle />
              Catat
            </Link>
          </Button>
        )}
      </header>

      <main className="px-4 py-4">
        <KeuanganClient initialData={initialData} yearOptions={yearOptions} />
      </main>
    </div>
  );
}
