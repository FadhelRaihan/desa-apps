import { redirect } from "next/navigation";
import { getSafeSession } from "@/lib/rbac";
import {
  listActiveJenisSurat,
  listSuratForActor,
} from "@/services/surat.service";
import { SuratCreateSheet } from "@/components/surat/surat-create-sheet";
import { SuratListClient } from "@/components/surat/surat-list-client";

export default async function SuratPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; ajukan?: string }>;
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

  const [resolvedParams, data, jenisSuratList] = await Promise.all([
    searchParams,
    listSuratForActor(actor),
    listActiveJenisSurat(),
  ]);

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-3">
        <h1 className="text-base font-bold tracking-tight">Surat</h1>
        <SuratCreateSheet
          jenisSuratList={jenisSuratList}
          defaultOpen={resolvedParams.ajukan === "1"}
        />
      </header>

      <main className="px-4 py-4">
        <SuratListClient
          myRequests={data.myRequests}
          actionQueue={data.actionQueue}
          pendingActionCount={data.pendingActionCount}
          actorRole={actor.role}
          initialTab={resolvedParams.tab}
        />
      </main>
    </div>
  );
}
