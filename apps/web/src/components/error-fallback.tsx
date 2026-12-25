"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

const CHUNK_RELOAD_KEY = "desa_chunk_reload_at";
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

function isChunkLoadError(error: Error & { digest?: string }): boolean {
  const message = `${error.name} ${error.message}`.toLowerCase();
  return (
    message.includes("chunkloaderror") ||
    message.includes("loading chunk") ||
    message.includes("failed to fetch dynamically imported module")
  );
}

interface ErrorFallbackProps {
  error: Error & { digest?: string };
  reset: () => void;
  showHomeLink?: boolean;
}

export function ErrorFallback({
  error,
  reset,
  showHomeLink = true,
}: ErrorFallbackProps) {
  useEffect(() => {
    console.error("[AppErrorBoundary]", error);

    if (!isChunkLoadError(error)) {
      return;
    }

    try {
      const lastReload = Number(
        window.sessionStorage.getItem(CHUNK_RELOAD_KEY) || "0"
      );
      if (Date.now() - lastReload > CHUNK_RELOAD_COOLDOWN_MS) {
        window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
        window.location.reload();
      }
    } catch {
      // Abaikan jika sessionStorage tidak tersedia pada mode WebView terbatas
    }
  }, [error]);

  function handleReload() {
    try {
      window.location.reload();
    } catch {
      reset();
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-md items-center justify-center px-4 py-8">
      <Card className="w-full py-5 text-center">
        <CardHeader className="items-center gap-2 px-5">
          <div className="flex size-12 items-center justify-center rounded-full bg-warning text-warning-foreground">
            <AlertTriangle className="size-6" />
          </div>
          <CardTitle className="text-base">Terjadi Gangguan Tampilan</CardTitle>
        </CardHeader>
        <CardContent className="px-5 text-xs text-muted-foreground">
          Aplikasi sedang memuat versi terbaru atau mengalami gangguan sementara
          di perangkat ini. Silakan muat ulang halaman.
        </CardContent>
        <CardFooter className="flex flex-col gap-2 px-5 pt-2">
          <Button type="button" onClick={handleReload} className="min-h-11 w-full">
            <RotateCcw data-icon="inline-start" />
            <span>Muat Ulang Halaman</span>
          </Button>
          {showHomeLink && (
            <Button asChild variant="outline" className="min-h-11 w-full">
              <Link href="/beranda">
                <Home data-icon="inline-start" />
                <span>Kembali ke Beranda</span>
              </Link>
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
