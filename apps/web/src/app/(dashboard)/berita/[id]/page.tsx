import { notFound, redirect } from "next/navigation";
import { AppError } from "@/lib/api-response";
import { getSafeSession } from "@/lib/rbac";
import { getBeritaDetail } from "@/services/berita.service";
import { BeritaDetailClient } from "@/components/berita/berita-detail-client";

export default async function BeritaDetailPage({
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
    const berita = await getBeritaDetail(id, actor);
    return <BeritaDetailClient berita={berita} />;
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 404) {
      notFound();
    }
    throw error;
  }
}
