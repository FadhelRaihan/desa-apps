import { notFound, redirect } from "next/navigation";
import { AppError } from "@/lib/api-response";
import { getSafeSession } from "@/lib/rbac";
import { getPengaduanDetail } from "@/services/pengaduan.service";
import { PengaduanDetailClient } from "@/components/pengaduan/pengaduan-detail-client";

export default async function PengaduanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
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

  const { id } = await params;

  try {
    const detail = await getPengaduanDetail(id, actor);
    return (
      <PengaduanDetailClient
        initialPengaduan={detail}
        actorRole={actor.role}
      />
    );
  } catch (error) {
    if (error instanceof AppError) {
      if (error.statusCode === 403) {
        redirect("/forbidden");
      }
      if (error.statusCode === 404) {
        notFound();
      }
    }
    throw error;
  }
}
