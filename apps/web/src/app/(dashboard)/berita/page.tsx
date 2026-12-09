import Link from "next/link";
import { redirect } from "next/navigation";
import { Newspaper, Settings2 } from "lucide-react";
import { formatDateId } from "@/lib/format-warga";
import { getSafeSession } from "@/lib/rbac";
import { listPublishedBerita } from "@/services/berita.service";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export default async function BeritaPage() {
  const session = await getSafeSession();
  if (!session?.user?.id) {
    redirect("/masuk");
  }

  const canManage =
    session.user.role === "RW" ||
    session.user.role === "RT" ||
    session.user.role === "SEKRETARIS";

  const items = await listPublishedBerita();

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-3">
        <h1 className="text-base font-bold tracking-tight">Berita</h1>
        {canManage && (
          <Button asChild size="sm" variant="outline">
            <Link href="/berita/kelola">
              <Settings2 />
              Kelola
            </Link>
          </Button>
        )}
      </header>

      <main className="px-4 py-4">
        {items.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Newspaper />
              </EmptyMedia>
              <EmptyTitle>Belum ada berita terbaru</EmptyTitle>
              <EmptyDescription>
                Pengumuman dan informasi kegiatan warga RW akan tampil di sini.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-2.5">
            {items.map((item) => (
              <Link key={item.id} href={`/berita/${item.id}`} className="block">
                <Card className="py-3 transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.99]">
                  <CardHeader className="flex-row items-center gap-3 px-3.5">
                    {item.thumbnail_url && (
                      <img
                        src={item.thumbnail_url}
                        alt={item.judul}
                        className="size-16 shrink-0 rounded-lg border border-border object-cover"
                      />
                    )}
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <CardTitle className="line-clamp-2 leading-snug">
                        {item.judul}
                      </CardTitle>
                      <CardDescription className="truncate text-xs">
                        {item.author.nama_lengkap} ·{" "}
                        {formatDateId(item.published_at ?? item.created_at)}
                      </CardDescription>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
