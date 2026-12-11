import { redirect } from "next/navigation";
import { getSafeSession } from "@/lib/rbac";
import { MasukClient } from "@/components/auth/masuk-client";

export default async function MasukPage() {
  const session = await getSafeSession();
  if (session?.user) {
    redirect("/beranda");
  }

  return <MasukClient />;
}
