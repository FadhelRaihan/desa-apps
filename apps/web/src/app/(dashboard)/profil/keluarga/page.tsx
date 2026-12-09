import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSafeSession } from "@/lib/rbac";
import { getMyFamily } from "@/services/keluarga.service";
import { listMyChangeRequests } from "@/services/perubahan-data.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  KeluargaClient,
  type FamilyChangeRequestDto,
  type FamilyDataDto,
} from "@/components/profil/keluarga-client";

export default async function KeluargaPage() {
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

  const [rawFamily, rawRequests] = await Promise.all([
    getMyFamily(actor),
    listMyChangeRequests(actor),
  ]);

  const mapMember = (
    member: (typeof rawFamily.members)[number]
  ): FamilyDataDto["members"][number] => ({
    id: member.id,
    nama_lengkap: member.nama_lengkap,
    nik: member.nik,
    jenis_kelamin: member.jenis_kelamin,
    tanggal_lahir: member.tanggal_lahir
      ? member.tanggal_lahir.toISOString()
      : null,
    email: member.email,
    hasAccount: member.hasAccount,
    role: member.role,
    hubungan_kk: member.hubungan_kk,
    no_hp: member.no_hp,
    status_anggota: member.status_anggota,
    member_rejected_reason: member.member_rejected_reason,
  });

  const initialFamily: FamilyDataDto = {
    isKepalaKeluarga: rawFamily.isKepalaKeluarga,
    kk: rawFamily.kk,
    members: rawFamily.members.map(mapMember),
    archivedMembers: rawFamily.archivedMembers.map(mapMember),
  };

  const initialChangeRequests: FamilyChangeRequestDto[] = rawRequests.map(
    (req) => ({
      id: req.id,
      jenis: req.jenis,
      status: req.status,
      payload: req.payload as Record<string, unknown>,
      rejected_reason: req.rejected_reason,
      created_at: req.created_at.toISOString(),
      target_user: req.target_user,
    })
  );

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-3">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon-sm">
            <Link href="/profil" aria-label="Kembali ke Profil">
              <ArrowLeft />
            </Link>
          </Button>
          <h1 className="text-base font-bold tracking-tight">Data Keluarga</h1>
        </div>
        <Badge variant="info">{session.user.role}</Badge>
      </header>

      <main className="px-4 py-4">
        <KeluargaClient
          currentUserId={session.user.id}
          actorRole={session.user.role}
          initialFamily={initialFamily}
          initialChangeRequests={initialChangeRequests}
        />
      </main>
    </div>
  );
}
