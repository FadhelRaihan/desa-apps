import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageRoles } from "@/lib/rbac";
import { listPasswordResetRequests } from "@/services/password-reset.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  PasswordResetApprovalClient,
  type PasswordResetItemDto,
} from "@/components/warga/password-reset-approval-client";

export default async function PersetujuanSandiPage() {
  const actor = await requirePageRoles(["RT", "RW"]);
  const rawItems = await listPasswordResetRequests(actor);

  const items: PasswordResetItemDto[] = rawItems.map((item) => ({
    id: item.id,
    approver_role: item.approver_role,
    status: item.status,
    rejected_reason: item.rejected_reason,
    created_at: item.created_at.toISOString(),
    resolved_at: item.resolved_at ? item.resolved_at.toISOString() : null,
    user: item.user,
  }));

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-3">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon-sm">
            <Link href="/warga" aria-label="Kembali ke Data Warga">
              <ArrowLeft />
            </Link>
          </Button>
          <h1 className="text-base font-bold tracking-tight">
            Persetujuan Sandi
          </h1>
        </div>
        <Badge variant="info">{actor.role}</Badge>
      </header>

      <main className="px-4 py-4">
        <PasswordResetApprovalClient initialItems={items} />
      </main>
    </div>
  );
}
