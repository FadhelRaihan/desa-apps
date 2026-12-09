import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageRoles } from "@/lib/rbac";
import { listManageBerita } from "@/services/berita.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BeritaManageClient } from "@/components/berita/berita-manage-client";

export default async function BeritaKelolaPage() {
  const actor = await requirePageRoles(["RW", "RT", "SEKRETARIS"]);
  const items = await listManageBerita(actor);

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-3">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon-sm">
            <Link href="/berita" aria-label="Kembali ke Berita">
              <ArrowLeft />
            </Link>
          </Button>
          <h1 className="text-base font-bold tracking-tight">Kelola Berita</h1>
        </div>
        <Badge variant="info">{actor.role}</Badge>
      </header>

      <main className="px-4 py-4">
        <BeritaManageClient initialItems={items} />
      </main>
    </div>
  );
}
