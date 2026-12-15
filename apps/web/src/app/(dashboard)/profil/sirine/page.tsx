import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageRoles } from "@/lib/rbac";
import { isTuyaConfigured } from "@/lib/tuya";
import { SIRENE_MANAGER_ROLES } from "@/lib/validators/sirene";
import {
  getPendingTuyaDevices,
  listMySireneDevices,
  listRtKkOptionsForSirene,
} from "@/services/sirene.service";
import { SireneDevicesClient } from "@/components/sirene/sirene-devices-client";
import { Button } from "@/components/ui/button";

export default async function ProfilSirinePage({
  searchParams,
}: {
  searchParams: Promise<{ tuyaPending?: string; tuyaError?: string }>;
}) {
  const actor = await requirePageRoles(SIRENE_MANAGER_ROLES);
  const params = await searchParams;
  const pendingToken = params.tuyaPending?.trim() || null;
  const initialError = params.tuyaError?.trim() || null;

  const [devices, rtOptions, pendingDevices] = await Promise.all([
    listMySireneDevices(actor),
    listRtKkOptionsForSirene(actor),
    pendingToken
      ? getPendingTuyaDevices(actor, pendingToken)
      : Promise.resolve([]),
  ]);

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-border bg-background px-4 py-3">
        <Button asChild variant="ghost" size="icon-sm" aria-label="Kembali">
          <Link href="/profil">
            <ArrowLeft />
          </Link>
        </Button>
        <h1 className="text-base font-bold tracking-tight">
          Perangkat Sirine (IoT)
        </h1>
      </header>

      <main className="px-4 py-4">
        <SireneDevicesClient
          initialDevices={devices}
          rtOptions={rtOptions}
          defaultRtId={actor.rtId}
          tuyaConfigured={isTuyaConfigured()}
          pendingToken={pendingToken}
          pendingDevices={pendingDevices}
          initialError={initialError}
        />
      </main>
    </div>
  );
}
