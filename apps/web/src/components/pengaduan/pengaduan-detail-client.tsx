"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PengaduanStatus, Role } from "@prisma/client";
import {
  ArrowLeft,
  MessageSquare,
  ShieldAlert,
  UserSearch,
} from "lucide-react";
import { formatPengaduanStatus } from "@/lib/format-pengaduan";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { formatDateTimeId } from "@/lib/format-surat";
import type {
  AuditedPelaporIdentity,
  PengaduanItemDto,
} from "@/services/pengaduan.service";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

interface PengaduanDetailClientProps {
  initialPengaduan: PengaduanItemDto;
  actorRole: Role;
}

export function PengaduanDetailClient({
  initialPengaduan,
  actorRole,
}: PengaduanDetailClientProps) {
  const router = useRouter();
  const [pengaduan, setPengaduan] = useState<PengaduanItemDto>(initialPengaduan);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>();
  const [isBusy, setIsBusy] = useState(false);

  // Respond sheet
  const [respondOpen, setRespondOpen] = useState(false);
  const [nextStatus, setNextStatus] = useState<
    "IN_PROGRESS" | "RESOLVED" | "DISMISSED"
  >(
    initialPengaduan.status === "RESOLVED" ||
      initialPengaduan.status === "DISMISSED"
      ? initialPengaduan.status
      : "IN_PROGRESS"
  );
  const [responseText, setResponseText] = useState(
    initialPengaduan.response_text ?? ""
  );
  const [respondError, setRespondError] = useAutoDismissFeedback<string>();

  // Audit sheet
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditReason, setAuditReason] = useState("");
  const [auditError, setAuditError] = useAutoDismissFeedback<string>();
  const [auditedIdentity, setAuditedIdentity] =
    useState<AuditedPelaporIdentity | null>(null);

  useEffect(() => {
    setPengaduan(initialPengaduan);
  }, [initialPengaduan]);

  const statusInfo = formatPengaduanStatus(pengaduan.status);
  const canRespond =
    actorRole === "RW" ||
    (actorRole === "RT" && pengaduan.target === "RT");
  const canAuditIdentity = actorRole === "RW" && pengaduan.is_anonymous;

  const targetText =
    pengaduan.target === "RW"
      ? "Ketua RW"
      : pengaduan.rt
        ? `Ketua RT ${String(pengaduan.rt.nomor_rt).padStart(2, "0")}`
        : "Ketua RT";

  async function handleRespondSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRespondError(null);

    if (responseText.trim().length < 5) {
      setRespondError("Tanggapan tertulis minimal 5 karakter.");
      return;
    }

    setIsBusy(true);
    try {
      const response = await fetch(`/api/pengaduan/${pengaduan.id}/respond`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          responseText: responseText.trim(),
        }),
      });
      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
        data?: PengaduanItemDto;
      };

      if (!response.ok || !json.ok || !json.data) {
        setRespondError(json.error ?? "Gagal mengirim tanggapan.");
        return;
      }

      setPengaduan((prev) => ({
        ...json.data!,
        audit_logs: prev.audit_logs,
      }));
      setRespondOpen(false);
      setFeedback({
        type: "success",
        message: "Tanggapan pengaduan berhasil disimpan.",
      });
      router.refresh();
    } catch {
      setRespondError("Tidak dapat terhubung ke server.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleAuditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuditError(null);

    if (auditReason.trim().length < 10) {
      setAuditError("Alasan audit identitas minimal 10 karakter.");
      return;
    }

    setIsBusy(true);
    try {
      const response = await fetch(
        `/api/pengaduan/${pengaduan.id}/audit-identity`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: auditReason.trim() }),
        }
      );
      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
        data?: {
          identity: AuditedPelaporIdentity;
          auditLog: NonNullable<PengaduanItemDto["audit_logs"]>[number];
        };
      };

      if (!response.ok || !json.ok || !json.data) {
        setAuditError(json.error ?? "Gagal membuka identitas pelapor.");
        return;
      }

      setAuditedIdentity(json.data.identity);
      setPengaduan((prev) => ({
        ...prev,
        audit_logs: [json.data!.auditLog, ...(prev.audit_logs ?? [])],
      }));
      setAuditReason("");
      setAuditOpen(false);
      setFeedback({
        type: "success",
        message: "Identitas pelapor ditampilkan dan aktivitas audit telah dicatat.",
      });
      router.refresh();
    } catch {
      setAuditError("Tidak dapat terhubung ke server.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-border bg-background px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <Button asChild variant="ghost" size="icon-sm">
            <Link href="/pengaduan" aria-label="Kembali ke Pengaduan">
              <ArrowLeft />
            </Link>
          </Button>
          <h1 className="truncate text-base font-bold tracking-tight">
            Detail Pengaduan
          </h1>
        </div>
        <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
      </header>

      <main className="flex flex-col gap-4 px-4 py-4">
        {feedback && (
          <Alert variant={feedback.type}>
            <AlertDescription>{feedback.message}</AlertDescription>
          </Alert>
        )}

        <Card className="py-4">
          <CardHeader className="gap-1 px-4">
            <CardTitle>{pengaduan.judul}</CardTitle>
            <CardDescription className="text-xs">
              Ditujukan ke {targetText} · {formatDateTimeId(pengaduan.created_at)}
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-3 px-4 pt-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Pelapor</span>
              <span className="font-medium">
                {pengaduan.is_identity_hidden
                  ? "Anonim (Identitas Disembunyikan)"
                  : pengaduan.pelapor
                    ? `${pengaduan.pelapor.nama_lengkap} (RT ${String(
                        pengaduan.pelapor.nomor_rt
                      ).padStart(2, "0")})`
                    : "-"}
              </span>
            </div>

            <Separator />

            <p className="whitespace-pre-line text-sm leading-relaxed">
              {pengaduan.isi}
            </p>
          </CardContent>
        </Card>

        {pengaduan.response_text && (
          <Card className="border-info-border bg-info py-4">
            <CardHeader className="gap-1 px-4">
              <div className="flex items-center gap-2 text-info-foreground">
                <MessageSquare className="size-4" />
                <CardTitle className="text-info-foreground">
                  Tanggapan Pengurus
                </CardTitle>
              </div>
              <CardDescription className="text-xs text-info-foreground/80">
                {pengaduan.responder?.nama_lengkap ?? "Pengurus"} (
                {pengaduan.responder?.role ?? "-"}) ·{" "}
                {formatDateTimeId(pengaduan.responded_at)}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-4 pt-2">
              <p className="whitespace-pre-line text-sm leading-relaxed text-info-foreground">
                {pengaduan.response_text}
              </p>
            </CardContent>
          </Card>
        )}

        {auditedIdentity && (
          <Alert variant="warning">
            <ShieldAlert />
            <AlertTitle>Hasil Audit Identitas Pelapor</AlertTitle>
            <AlertDescription className="flex flex-col gap-1">
              <span>
                Nama: <strong>{auditedIdentity.nama_lengkap}</strong> (RT{" "}
                {String(auditedIdentity.nomor_rt).padStart(2, "0")})
              </span>
              <span>NIK: {auditedIdentity.nik ?? "-"}</span>
              <span>No. HP: {auditedIdentity.no_hp ?? "-"}</span>
              <span>Alamat: {auditedIdentity.alamat_lengkap}</span>
            </AlertDescription>
          </Alert>
        )}

        {(canRespond || canAuditIdentity) && (
          <div className="flex flex-col gap-2.5">
            {canRespond && (
              <Button
                type="button"
                onClick={() => {
                  setRespondError(null);
                  setRespondOpen(true);
                }}
                className="min-h-12 w-full"
              >
                <MessageSquare />
                {pengaduan.response_text ? "Perbarui Tanggapan" : "Tanggapi Pengaduan"}
              </Button>
            )}

            {canAuditIdentity && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setAuditError(null);
                  setAuditOpen(true);
                }}
                className="min-h-11 w-full"
              >
                <UserSearch />
                Audit Identitas Pelapor
              </Button>
            )}
          </div>
        )}

        {actorRole === "RW" &&
          pengaduan.audit_logs &&
          pengaduan.audit_logs.length > 0 && (
            <Card className="py-4">
              <CardHeader className="px-4 pb-2">
                <CardTitle>Riwayat Audit Identitas</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2.5 px-4">
                {pengaduan.audit_logs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col gap-0.5 rounded-lg border border-border px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        {log.accessed_by.nama_lengkap}
                      </span>
                      <span className="text-muted-foreground">
                        {formatDateTimeId(log.accessed_at)}
                      </span>
                    </div>
                    <span className="text-muted-foreground">
                      Alasan: {log.reason ?? "-"}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
      </main>

      {/* Sheet Tanggapan Pengaduan */}
      <Sheet
        open={respondOpen}
        onOpenChange={(open) => {
          if (!open && isBusy) return;
          setRespondOpen(open);
        }}
      >
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
        >
          <SheetHeader>
            <SheetTitle>Tanggapi Pengaduan</SheetTitle>
            <SheetDescription>
              Perbarui status laporan dan tuliskan tindak lanjut dari pengurus.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleRespondSubmit}
            className="flex flex-col gap-4 px-4 pb-6"
          >
            {respondError && (
              <Alert variant="destructive">
                <AlertDescription>{respondError}</AlertDescription>
              </Alert>
            )}

            <FieldGroup className="gap-3.5">
              <Field>
                <FieldLabel htmlFor="respond-status">Status Laporan</FieldLabel>
                <Select
                  value={nextStatus}
                  onValueChange={(val) =>
                    setNextStatus(
                      val as Extract<
                        PengaduanStatus,
                        "IN_PROGRESS" | "RESOLVED" | "DISMISSED"
                      >
                    )
                  }
                >
                  <SelectTrigger id="respond-status" className="min-h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectGroup>
                      <SelectItem value="IN_PROGRESS">Diproses</SelectItem>
                      <SelectItem value="RESOLVED">Selesai</SelectItem>
                      <SelectItem value="DISMISSED">Ditutup / Tidak Valid</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="respond-text">Tanggapan Tertulis</FieldLabel>
                <Textarea
                  id="respond-text"
                  rows={4}
                  value={responseText}
                  onChange={(e) => setResponseText(e.target.value)}
                  maxLength={2000}
                  placeholder="Contoh: Petugas keamanan akan mengecek lokasi malam ini."
                />
              </Field>
            </FieldGroup>

            <Button
              type="submit"
              disabled={isBusy}
              className="min-h-12 w-full"
            >
              {isBusy ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Menyimpan Tanggapan...
                </>
              ) : (
                "Simpan Tanggapan"
              )}
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* Sheet Audit Identitas Pelapor (Khusus RW) */}
      <Sheet
        open={auditOpen}
        onOpenChange={(open) => {
          if (!open && isBusy) return;
          setAuditOpen(open);
        }}
      >
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
        >
          <SheetHeader>
            <SheetTitle>Audit Identitas Pelapor</SheetTitle>
            <SheetDescription>
              Khusus Ketua RW. Setiap pembukaan identitas anonim dicatat permanen dalam log audit.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleAuditSubmit}
            className="flex flex-col gap-4 px-4 pb-6"
          >
            {auditError && (
              <Alert variant="destructive">
                <AlertDescription>{auditError}</AlertDescription>
              </Alert>
            )}

            <Field>
              <FieldLabel htmlFor="audit-reason">Alasan Audit (Wajib)</FieldLabel>
              <Textarea
                id="audit-reason"
                rows={3}
                value={auditReason}
                onChange={(e) => setAuditReason(e.target.value)}
                maxLength={300}
                placeholder="Contoh: Klarifikasi langsung terkait laporan darurat atau indikasi penyalahgunaan."
              />
              <FieldDescription>Minimal 10 karakter.</FieldDescription>
            </Field>

            <Button
              type="submit"
              disabled={isBusy}
              className="min-h-12 w-full"
            >
              {isBusy ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Membuka Identitas...
                </>
              ) : (
                "Buka Identitas & Catat Audit"
              )}
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
