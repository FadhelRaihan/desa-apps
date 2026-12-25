import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageRoles } from "@/lib/rbac";
import { listRtsWithStats } from "@/services/rt.service";
import { KelolaRtClient } from "@/components/profil/kelola-rt-client";
import { Button } from "@/components/ui/button";

export default async function KelolaRtPage() {
  await requirePageRoles(["RW"]);
  const rts = await listRtsWithStats();

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-border bg-background px-4 py-3">
        <Button asChild variant="ghost" size="icon-sm" aria-label="Kembali">
          <Link href="/profil">
            <ArrowLeft />
          </Link>
        </Button>
        <h1 className="text-base font-bold tracking-tight">
          Kelola Wilayah RT
        </h1>
      </header>

      <main className="px-4 py-4">
        <KelolaRtClient initialRts={rts} />
      </main>
    </div>
  );
}
