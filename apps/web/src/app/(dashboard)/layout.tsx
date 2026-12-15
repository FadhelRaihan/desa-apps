import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSafeSession } from "@/lib/rbac";
import { getVapidPublicKey } from "@/lib/web-push";
import { getActiveSireneForRt } from "@/services/sirene.service";
import { BottomNav } from "@/components/navigation/bottom-nav";
import { PwaManager } from "@/components/pwa/pwa-manager";
import { SireneRealtimeProvider } from "@/components/sirene/sirene-realtime-provider";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getSafeSession();
  if (!session?.user) {
    redirect("/masuk");
  }

  const [rtRow, activeSirene] = await Promise.all([
    prisma.rT.findUnique({
      where: { id: session.user.rtId },
      select: { nomor_rt: true },
    }),
    getActiveSireneForRt(session.user.rtId),
  ]);

  const realtimeUrl = process.env.NEXT_PUBLIC_REALTIME_URL?.trim() || null;

  return (
    <SireneRealtimeProvider
      rtId={session.user.rtId}
      rtNomor={rtRow?.nomor_rt ?? 1}
      realtimeUrl={realtimeUrl}
      initialActive={activeSirene}
    >
      <div className="mx-auto min-h-screen max-w-md bg-background pb-20 text-sm">
        {children}
        <PwaManager vapidPublicKey={getVapidPublicKey()} />
        <BottomNav />
      </div>
    </SireneRealtimeProvider>
  );
}
