import { redirect } from "next/navigation";
import { getSafeSession } from "@/lib/rbac";
import { getVapidPublicKey } from "@/lib/web-push";
import { BottomNav } from "@/components/navigation/bottom-nav";
import { PwaManager } from "@/components/pwa/pwa-manager";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getSafeSession();
  if (!session?.user) {
    redirect("/masuk");
  }

  return (
    <div className="mx-auto min-h-screen max-w-md bg-background pb-20 text-sm">
      {children}
      <PwaManager vapidPublicKey={getVapidPublicKey()} />
      <BottomNav />
    </div>
  );
}
