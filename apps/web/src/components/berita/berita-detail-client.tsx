"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Share2 } from "lucide-react";
import { cn } from "cn";
import { formatDateTimeId } from "@/lib/format-surat";
import type { BeritaItemDto } from "@/services/berita.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";

interface BeritaDetailClientProps {
  berita: BeritaItemDto;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "RW";
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function estimateReadingMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

export function BeritaDetailClient({ berita }: BeritaDetailClientProps) {
  const [copied, setCopied] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const paragraphs = berita.konten
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const readingMinutes = estimateReadingMinutes(berita.konten);
  const authorInitials = getInitials(berita.author.nama_lengkap);

  async function handleShare() {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: berita.judul,
          url: shareUrl,
        });
        return;
      } catch {
        // Pengguna membatalkan dialog share atau browser menolak
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan jika clipboard tidak tersedia
    }
  }

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-border bg-background px-4 py-3">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon-sm">
            <Link href="/berita" aria-label="Kembali ke daftar berita">
              <ArrowLeft />
            </Link>
          </Button>
          <span className="text-base font-bold tracking-tight">Berita</span>
        </div>

        <div className="flex items-center gap-1.5">
          {!berita.is_published && <Badge variant="warning">Draft</Badge>}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleShare}
            aria-label="Bagikan berita"
          >
            {copied ? (
              <>
                <Check className="size-4" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Share2 className="size-4" />
                <span>Bagikan</span>
              </>
            )}
          </Button>
        </div>
      </header>

      <article className="flex flex-col">
        {berita.thumbnail_url && (
          <button
            type="button"
            onClick={() => setPreviewUrl(berita.thumbnail_url)}
            className="w-full overflow-hidden bg-muted"
          >
            <img
              src={berita.thumbnail_url}
              alt={berita.judul}
              className="aspect-[16/10] w-full object-cover"
            />
          </button>
        )}

        <div className="flex flex-col gap-4 px-4 py-4">
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <Badge variant="info">Pengumuman RW</Badge>
              <span className="text-xs text-muted-foreground">
                {readingMinutes} mnt baca
              </span>
            </div>

            <h1 className="text-lg font-bold leading-snug tracking-tight text-foreground">
              {berita.judul}
            </h1>

            <div className="flex items-center gap-2.5 pt-0.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground">
                {authorInitials}
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-xs font-semibold text-foreground">
                  {berita.author.nama_lengkap} · {berita.author.role}
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatDateTimeId(berita.published_at ?? berita.created_at)}
                </span>
              </div>
            </div>
          </div>

          <Separator />

          <div className="flex flex-col gap-3.5">
            {paragraphs.map((paragraph, index) => (
              <p
                key={index}
                className="whitespace-pre-line text-sm leading-7 text-foreground/90"
              >
                {paragraph}
              </p>
            ))}
          </div>

          {berita.galeri_urls.length > 0 && (
            <div className="flex flex-col gap-2 pt-1">
              <span className="text-xs font-semibold text-muted-foreground">
                Dokumentasi Kegiatan ({berita.galeri_urls.length})
              </span>
              <div
                className={cn(
                  "grid gap-2",
                  berita.galeri_urls.length === 1 ? "grid-cols-1" : "grid-cols-2"
                )}
              >
                {berita.galeri_urls.map((url, index) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setPreviewUrl(url)}
                    className="overflow-hidden rounded-xl border border-border bg-muted transition-opacity active:opacity-80"
                  >
                    <img
                      src={url}
                      alt={`Dokumentasi ${index + 1}`}
                      className={cn(
                        "w-full object-cover",
                        berita.galeri_urls.length === 1
                          ? "max-h-64"
                          : "aspect-[4/3]"
                      )}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          <Separator className="mt-2" />

          <Button asChild variant="outline" className="min-h-11 w-full">
            <Link href="/berita">Lihat Berita Lainnya</Link>
          </Button>
        </div>
      </article>

      <Dialog
        open={Boolean(previewUrl)}
        onOpenChange={(open) => {
          if (!open) setPreviewUrl(null);
        }}
      >
        <DialogContent className="max-w-md p-2">
          <DialogTitle className="sr-only">Pratinjau Foto Berita</DialogTitle>
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Pratinjau foto berita"
              className="max-h-[80vh] w-full rounded-md object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
