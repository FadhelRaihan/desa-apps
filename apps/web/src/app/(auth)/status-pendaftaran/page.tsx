"use client";

import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Search,
  XCircle,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

interface KkStatusData {
  noKkMasked: string;
  rtNomor: number;
  alamatLengkap: string;
  status: "PENDING_RT" | "APPROVED_RT" | "APPROVED" | "REJECTED";
  rejectedReason: string | null;
  memberCount: number;
  createdAt: string;
}

const STATUS_META = {
  PENDING_RT: {
    label: "Menunggu Persetujuan RT",
    variant: "warning" as const,
    icon: Clock,
    description:
      "Pendaftaran sudah diterima dan sedang menunggu pemeriksaan Ketua RT setempat.",
  },
  APPROVED_RT: {
    label: "Disetujui RT · Menunggu RW",
    variant: "info" as const,
    icon: Clock,
    description:
      "Ketua RT sudah menyetujui. Menunggu persetujuan akhir Ketua RW agar akun aktif.",
  },
  APPROVED: {
    label: "Disetujui · Akun Aktif",
    variant: "success" as const,
    icon: CheckCircle2,
    description:
      "Seluruh anggota keluarga sudah aktif dan dapat langsung masuk menggunakan email masing-masing.",
  },
  REJECTED: {
    label: "Pendaftaran Ditolak",
    variant: "danger" as const,
    icon: XCircle,
    description:
      "Pendaftaran belum disetujui. Periksa catatan penolakan di bawah ini.",
  },
};

function StatusPendaftaranContent() {
  const searchParams = useSearchParams();
  const initialNoKk = searchParams.get("noKk") ?? "";
  const isJustRegistered = searchParams.get("registered") === "1";

  const [query, setQuery] = useState(initialNoKk);
  const [result, setResult] = useState<KkStatusData | null>(null);
  const [errorMessage, setErrorMessage] = useAutoDismissFeedback<string>();
  const [isLoading, setIsLoading] = useState(false);

  const checkStatus = useCallback(async (keyword: string) => {
    const trimmed = keyword.trim();
    if (!trimmed) {
      return;
    }
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const param = trimmed.includes("@")
        ? `email=${encodeURIComponent(trimmed)}`
        : `noKk=${encodeURIComponent(trimmed)}`;
      const response = await fetch(`/api/kk/status?${param}`);
      const json = (await response.json()) as {
        ok: boolean;
        data?: KkStatusData;
        error?: string;
      };

      if (!response.ok || !json.ok || !json.data) {
        setResult(null);
        setErrorMessage(json.error ?? "Data pendaftaran tidak ditemukan.");
        return;
      }

      setResult(json.data);
    } catch {
      setErrorMessage("Gagal memuat status pendaftaran. Coba lagi.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialNoKk) {
      void checkStatus(initialNoKk);
    }
  }, [initialNoKk, checkStatus]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await checkStatus(query);
  }

  const statusMeta = result ? STATUS_META[result.status] : null;
  const StatusIcon = statusMeta?.icon ?? Clock;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-background px-4 pt-5 pb-24">
      <div className="mb-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/masuk">
            <ArrowLeft data-icon="inline-start" />
            <span>Kembali ke Masuk</span>
          </Link>
        </Button>
      </div>

      <header className="mb-4 flex flex-col gap-1">
        <h1 className="text-base font-bold tracking-tight">
          Status Pendaftaran KK
        </h1>
        <p className="text-xs text-muted-foreground">
          Masukkan Nomor KK (16 angka) atau alamat email anggota yang didaftarkan.
        </p>
      </header>

      {isJustRegistered && (
        <Alert variant="success" className="mb-4">
          <CheckCircle2 />
          <AlertDescription className="text-xs">
            Pendaftaran KK berhasil dikirim dan menunggu persetujuan Ketua RT
            dan Ketua RW.
          </AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="mb-4 flex flex-col gap-3">
        <FieldGroup className="gap-3">
          <Field>
            <FieldLabel htmlFor="statusQuery" className="sr-only">
              Nomor KK atau Email
            </FieldLabel>
            <Input
              id="statusQuery"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Nomor KK atau alamat email"
              required
            />
          </Field>
        </FieldGroup>
        <Button type="submit" size="lg" disabled={isLoading} className="w-full">
          {isLoading ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <Search data-icon="inline-start" />
          )}
          <span>{isLoading ? "Mencari..." : "Periksa Status"}</span>
        </Button>
      </form>

      {errorMessage && (
        <Alert variant="destructive">
          <XCircle />
          <AlertDescription className="text-xs">{errorMessage}</AlertDescription>
        </Alert>
      )}

      {result && statusMeta && (
        <Card className="gap-4 py-4">
          <CardHeader className="px-4">
            <Badge variant={statusMeta.variant} className="px-2.5 py-1 text-xs">
              <StatusIcon />
              <span>{statusMeta.label}</span>
            </Badge>
          </CardHeader>

          <CardContent className="flex flex-col gap-3 px-4">
            <p className="text-sm leading-relaxed">{statusMeta.description}</p>

            <div className="flex flex-col gap-1.5 rounded-lg bg-muted p-3.5 text-xs text-muted-foreground">
              <p>
                <strong className="text-foreground">Nomor KK:</strong>{" "}
                {result.noKkMasked}
              </p>
              <p>
                <strong className="text-foreground">Wilayah:</strong> RT{" "}
                {String(result.rtNomor).padStart(2, "0")}
              </p>
              <p>
                <strong className="text-foreground">Alamat:</strong>{" "}
                {result.alamatLengkap}
              </p>
              <p>
                <strong className="text-foreground">Anggota Terdaftar:</strong>{" "}
                {result.memberCount} orang
              </p>
            </div>

            {result.status === "REJECTED" && result.rejectedReason && (
              <Alert variant="destructive">
                <XCircle />
                <AlertDescription className="text-xs">
                  <strong>Alasan Penolakan:</strong> {result.rejectedReason}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>

          {result.status === "APPROVED" && (
            <CardFooter className="px-4">
              <Button asChild size="lg" className="w-full">
                <Link href="/masuk">Masuk Sekarang</Link>
              </Button>
            </CardFooter>
          )}
        </Card>
      )}
    </main>
  );
}

export default function StatusPendaftaranPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-screen w-full max-w-md items-center justify-center bg-background px-4 py-8">
          <p className="text-sm text-muted-foreground">Memuat halaman...</p>
        </main>
      }
    >
      <StatusPendaftaranContent />
    </Suspense>
  );
}
