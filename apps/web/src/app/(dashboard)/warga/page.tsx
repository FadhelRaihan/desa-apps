import { requirePageRoles } from "@/lib/rbac";
import { listKartuKeluargaForApprover } from "@/services/kk.service";
import { listPendingMembersForApprover } from "@/services/keluarga.service";
import { listChangeRequestsForApprover } from "@/services/perubahan-data.service";
import { Badge } from "@/components/ui/badge";
import {
  WargaApprovalClient,
  type ChangeRequestApproverDto,
  type KkItemDto,
  type PendingMemberDto,
} from "@/components/warga/warga-approval-client";

export default async function WargaPage() {
  const actor = await requirePageRoles(["RT", "RW"]);
  const [rawItems, rawMembers, rawChanges] = await Promise.all([
    listKartuKeluargaForApprover(actor),
    listPendingMembersForApprover(actor),
    listChangeRequestsForApprover(actor),
  ]);

  const items: KkItemDto[] = rawItems.map((item) => ({
    id: item.id,
    no_kk: item.no_kk,
    alamat_lengkap: item.alamat_lengkap,
    status: item.status,
    rejected_reason: item.rejected_reason,
    created_at: item.created_at.toISOString(),
    rt: item.rt,
    users: item.users.map((user) => ({
      ...user,
      tanggal_lahir: user.tanggal_lahir
        ? user.tanggal_lahir.toISOString()
        : null,
    })),
  }));

  const pendingMembers: PendingMemberDto[] = rawMembers.map((member) => ({
    id: member.id,
    nama_lengkap: member.nama_lengkap,
    nik: member.nik,
    jenis_kelamin: member.jenis_kelamin,
    tanggal_lahir: member.tanggal_lahir
      ? member.tanggal_lahir.toISOString()
      : null,
    email: member.email,
    hubungan_kk: member.hubungan_kk,
    no_hp: member.no_hp,
    status_anggota: member.status_anggota,
    member_rejected_reason: member.member_rejected_reason,
    created_at: member.created_at.toISOString(),
    rt: member.rt,
    kk: member.kk,
  }));

  const changeRequests: ChangeRequestApproverDto[] = rawChanges.map((req) => ({
    id: req.id,
    jenis: req.jenis,
    status: req.status,
    payload: req.payload as Record<string, unknown>,
    rejected_reason: req.rejected_reason,
    created_at: req.created_at.toISOString(),
    rt: req.rt,
    kk: req.kk,
    requester: req.requester,
    target_user: req.target_user,
  }));

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-3">
        <h1 className="text-base font-bold tracking-tight">
          Data Warga &amp; KK
        </h1>
        <Badge variant="info">{actor.role}</Badge>
      </header>

      <main className="px-4 py-4">
        <WargaApprovalClient
          initialItems={items}
          initialPendingMembers={pendingMembers}
          initialChangeRequests={changeRequests}
          actorRole={actor.role}
        />
      </main>
    </div>
  );
}
