import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageRoles } from "@/lib/rbac";
import {
  listRtsForPengurus,
  listWargaForPengurus,
} from "@/services/pengurus.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  KelolaPengurusClient,
  type PengurusRtDto,
  type PengurusUserDto,
} from "@/components/profil/kelola-pengurus-client";

export default async function KelolaPengurusPage() {
  const actor = await requirePageRoles(["RW"]);
  const [users, rts]: [PengurusUserDto[], PengurusRtDto[]] =
    await Promise.all([listWargaForPengurus(), listRtsForPengurus()]);

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-3">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon-sm">
            <Link href="/profil" aria-label="Kembali ke Profil">
              <ArrowLeft />
            </Link>
          </Button>
          <h1 className="text-base font-bold tracking-tight">
            Kelola Pengurus
          </h1>
        </div>
        <Badge variant="info">{actor.role}</Badge>
      </header>

      <main className="px-4 py-4">
        <KelolaPengurusClient initialUsers={users} initialRts={rts} />
      </main>
    </div>
  );
}
