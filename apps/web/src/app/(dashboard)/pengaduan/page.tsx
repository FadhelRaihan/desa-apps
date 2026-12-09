import { redirect } from "next/navigation";
import { getSafeSession } from "@/lib/rbac";
import { listPengaduanForActor } from "@/services/pengaduan.service";
import { PengaduanCreateSheet } from "@/components/pengaduan/pengaduan-create-sheet";
import { PengaduanListClient } from "@/components/pengaduan/pengaduan-list-client";

export default async function PengaduanPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; buat?: string }>;
}) {
  const session = await getSafeSession();
  if (!session?.user?.id) {
    redirect("/masuk");
  }

  const actor = {
    id: session.user.id,
    role: session.user.role,
    rtId: session.user.rtId,
    kkId: session.user.kkId,
    name: session.user.name,
    email: session.user.email,
  };

  const [resolvedParams, data] = await Promise.all([
    searchParams,
    listPengaduanForActor(actor),
  ]);

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-3">
        <h1 className="text-base font-bold tracking-tight">Pengaduan</h1>
        <PengaduanCreateSheet defaultOpen={resolvedParams.buat === "1"} />
      </header>

      <main className="px-4 py-4">
        <PengaduanListClient
          myReports={data.myReports}
          inbox={data.inbox}
          openInboxCount={data.openInboxCount}
          actorRole={actor.role}
          initialTab={resolvedParams.tab}
        />
      </main>
    </div>
  );
}
