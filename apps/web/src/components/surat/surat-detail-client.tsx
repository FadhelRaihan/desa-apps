"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import { cn } from "cn";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  ExternalLink,
  FileUp,
  XCircle,
} from "lucide-react";
import { formatDateTimeId, formatSuratStatus } from "@/lib/format-surat";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import type { SuratItemDto } from "@/services/surat.service";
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
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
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

const MAX_CLIENT_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_CLIENT_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
]);

interface SuratDetailClientProps {
  initialSurat: SuratItemDto;
  actorId: string;
  actorRole: Role;
}

type StepState = "done" | "current" | "rejected" | "pending";

interface TimelineStep {
  title: string;
  subtitle: string;
  state: StepState;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function buildTimelineSteps(surat: SuratItemDto): TimelineStep[] {
  const step1: TimelineStep = {
    title: "Pengajuan Dikirim",
    subtitle: `${surat.user.nama_lengkap} · ${formatDateTimeId(surat.created_at)}`,
    state: "done",
  };

  let step2: TimelineStep;
  if (surat.rt_approved_at) {
    step2 = {
      title: "Persetujuan Ketua RT",
      subtitle: `${surat.rt_approver?.nama_lengkap ?? "Ketua RT"} · ${formatDateTimeId(surat.rt_approved_at)}`,
      state: "done",
    };
  } else if (surat.status === "REJECTED") {
    step2 = {
      title: "Persetujuan Ketua RT",
      subtitle: "Pengajuan ditolak pada tahap RT",
      state: "rejected",
    };
  } else if (surat.status === "PENDING_RT") {
    step2 = {
      title: "Persetujuan Ketua RT",
      subtitle: "Menunggu tinjauan Ketua RT",
      state: "current",
    };
  } else {
    step2 = {
      title: "Persetujuan Ketua RT",
      subtitle: "Menunggu tahap sebelumnya",
      state: "pending",
    };
  }

  let step3: TimelineStep;
  if (surat.rw_approved_at) {
    step3 = {
      title: "Persetujuan Ketua RW",
      subtitle: `${surat.rw_approver?.nama_lengkap ?? "Ketua RW"} · ${formatDateTimeId(surat.rw_approved_at)}`,
      state: "done",
    };
  } else if (surat.status === "REJECTED" && Boolean(surat.rt_approved_at)) {
    step3 = {
      title: "Persetujuan Ketua RW",
      subtitle: "Pengajuan ditolak pada tahap RW",
      state: "rejected",
    };
  } else if (surat.status === "APPROVED_RT") {
    step3 = {
      title: "Persetujuan Ketua RW",
      subtitle: "Menunggu tinjauan Ketua RW",
      state: "current",
    };
  } else {
    step3 = {
      title: "Persetujuan Ketua RW",
      subtitle:
        surat.status === "REJECTED"
          ? "Tidak dilanjutkan"
          : "Menunggu persetujuan RT",
      state: "pending",
    };
  }

  let step4: TimelineStep;
  if (surat.status === "COMPLETED") {
    step4 = {
      title: "Surat Diterbitkan (Sekretaris)",
      subtitle: `${surat.sekretaris_uploader?.nama_lengkap ?? "Sekretaris RW"} · ${formatDateTimeId(surat.sekretaris_uploaded_at)}`,
      state: "done",
    };
  } else if (surat.status === "APPROVED_RW") {
    step4 = {
      title: "Penerbitan Surat (Sekretaris)",
      subtitle: "Menunggu unggah berkas surat selesai",
      state: "current",
    };
  } else {
    step4 = {
      title: "Penerbitan Surat (Sekretaris)",
      subtitle:
        surat.status === "REJECTED"
          ? "Tidak dilanjutkan"
          : "Menunggu persetujuan RW",
      state: "pending",
    };
  }

  return [step1, step2, step3, step4];
}

function StepIcon({ state }: { state: StepState }) {
  if (state === "done") {
    return (
      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-success text-success-foreground">
        <CheckCircle2 className="size-4" />
      </div>
    );
  }
  if (state === "rejected") {
    return (
      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-danger-subtle text-danger-subtle-foreground">
        <XCircle className="size-4" />
      </div>
    );
  }
  if (state === "current") {
    return (
      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-info text-info-foreground">
        <Clock className="size-4" />
      </div>
    );
  }
  return (
    <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
      <Circle className="size-3.5" />
    </div>
  );
}

export function SuratDetailClient({
  initialSurat,
  actorId,
  actorRole,
}: SuratDetailClientProps) {
  const router = useRouter();
  const [surat, setSurat] = useState<SuratItemDto>(initialSurat);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>();
  const [isActionLoading, setIsActionLoading] = useState(false);

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useAutoDismissFeedback<string>();

  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useAutoDismissFeedback<string>();

  useEffect(() => {
    setSurat(initialSurat);
  }, [initialSurat]);

  const statusInfo = formatSuratStatus(surat.status);
  const steps = buildTimelineSteps(surat);
  const isOfficer =
    actorRole === "RT" || actorRole === "RW" || actorRole === "SEKRETARIS";

  const canDownload =
    surat.status === "COMPLETED" &&
    surat.has_file &&
    (surat.user_id === actorId ||
      actorRole === "SEKRETARIS" ||
      actorRole === "RW");

  const canApproveRt = actorRole === "RT" && surat.status === "PENDING_RT";
  const canApproveRw =
    actorRole === "RW" &&
    (surat.status === "APPROVED_RT" || surat.status === "PENDING_RT");
  const canReject = canApproveRt || canApproveRw;
  const canUpload = actorRole === "SEKRETARIS" && surat.status === "APPROVED_RW";

  async function handleApprove(endpoint: "approve-rt" | "approve-rw") {
    setFeedback(null);
    setIsActionLoading(true);
    try {
      const response = await fetch(`/api/surat/${surat.id}/${endpoint}`, {
        method: "PATCH",
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setFeedback({
          type: "destructive",
          message: payload.error || "Gagal menyetujui pengajuan surat.",
        });
        return;
      }

      setSurat(payload.data);
      setFeedback({
        type: "success",
        message:
          endpoint === "approve-rt"
            ? "Surat disetujui RT dan diteruskan ke Ketua RW."
            : "Surat disetujui RW dan siap diproses Sekretaris.",
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setIsActionLoading(false);
    }
  }

  async function handleRejectSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRejectError(null);

    const trimmed = rejectReason.trim();
    if (trimmed.length < 5) {
      setRejectError("Alasan penolakan wajib diisi minimal 5 karakter.");
      return;
    }

    setIsActionLoading(true);
    try {
      const response = await fetch(`/api/surat/${surat.id}/reject`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: trimmed }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setRejectError(payload.error || "Gagal menolak pengajuan surat.");
        return;
      }

      setSurat(payload.data);
      setRejectOpen(false);
      setRejectReason("");
      setFeedback({
        type: "success",
        message: "Pengajuan surat telah ditolak.",
      });
      router.refresh();
    } catch {
      setRejectError("Tidak dapat terhubung ke server.");
    } finally {
      setIsActionLoading(false);
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setUploadError(null);
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_CLIENT_FILE_BYTES) {
      setSelectedFile(null);
      setUploadError("Ukuran berkas maksimal 10MB.");
      return;
    }

    const mime = file.type.toLowerCase();
    const ext = file.name.toLowerCase().split(".").pop() ?? "";
    const validExt = ext === "pdf" || ext === "jpg" || ext === "jpeg" || ext === "png";
    if ((mime && !ALLOWED_CLIENT_TYPES.has(mime)) || !validExt) {
      setSelectedFile(null);
      setUploadError("Format berkas harus PDF, JPG, atau PNG.");
      return;
    }

    setSelectedFile(file);
  }

  async function handleUploadSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUploadError(null);

    if (!selectedFile) {
      setUploadError("Pilih berkas PDF, JPG, atau PNG terlebih dahulu.");
      return;
    }

    setIsActionLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch(`/api/surat/${surat.id}/upload`, {
        method: "POST",
        body: formData,
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setUploadError(payload.error || "Gagal mengunggah berkas surat.");
        return;
      }

      setSurat(payload.data);
      setUploadOpen(false);
      setSelectedFile(null);
      setFeedback({
        type: "success",
        message: "Berkas surat berhasil diunggah. Warga kini dapat mengunduhnya.",
      });
      router.refresh();
    } catch {
      setUploadError("Tidak dapat terhubung ke server.");
    } finally {
      setIsActionLoading(false);
    }
  }

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-border bg-background px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <Button asChild variant="ghost" size="icon-sm">
            <Link href="/surat" aria-label="Kembali ke daftar surat">
              <ArrowLeft />
            </Link>
          </Button>
          <h1 className="truncate text-base font-bold tracking-tight">
            Detail Surat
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

        {surat.status === "REJECTED" && surat.rejected_reason && (
          <Alert variant="destructive">
            <AlertTitle>Pengajuan Ditolak</AlertTitle>
            <AlertDescription>{surat.rejected_reason}</AlertDescription>
          </Alert>
        )}

        <Card className="py-4">
          <CardHeader className="gap-1 px-4">
            <CardTitle className="text-sm">{surat.jenis_surat.nama}</CardTitle>
            <CardDescription className="text-xs">
              Diajukan pada {formatDateTimeId(surat.created_at)}
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-3 px-4 pt-3">
            <Separator />

            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">
                Keperluan
              </span>
              <p className="text-sm leading-relaxed">{surat.keperluan}</p>
            </div>

            <Separator />

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">Pemohon</span>
                <span className="font-medium">{surat.user.nama_lengkap}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">Wilayah</span>
                <span className="font-medium">
                  RT {String(surat.user.rt.nomor_rt).padStart(2, "0")}
                </span>
              </div>

              {isOfficer && (
                <>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">NIK</span>
                    <span className="font-medium">{surat.user.nik ?? "-"}</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">No. KK</span>
                    <span className="font-medium">{surat.user.kk.no_kk}</span>
                  </div>
                  <div className="col-span-2 flex flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">Alamat</span>
                    <span className="text-sm">{surat.user.kk.alamat_lengkap}</span>
                  </div>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="py-4">
          <CardHeader className="px-4 pb-2">
            <CardTitle className="text-sm">Riwayat Proses (4 Tahap)</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col px-4">
            {steps.map((step, index) => {
              const isLast = index === steps.length - 1;
              return (
                <div key={step.title} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <StepIcon state={step.state} />
                    {!isLast && (
                      <div className="my-1 w-0.5 flex-1 bg-border" />
                    )}
                  </div>
                  <div className={cn("flex flex-col gap-0.5", !isLast && "pb-4")}>
                    <span className="text-sm font-semibold">{step.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {step.subtitle}
                    </span>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {canDownload && (
          <div className="flex flex-col gap-2.5">
            <Button asChild className="min-h-12 w-full">
              <a href={`/api/surat/${surat.id}/download`}>
                <Download />
                Unduh Surat
              </a>
            </Button>
            <Button asChild variant="outline" className="min-h-11 w-full">
              <a
                href={`/api/surat/${surat.id}/download?preview=1`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink />
                Lihat Berkas di Tab Baru
              </a>
            </Button>
          </div>
        )}

        {(canApproveRt || canApproveRw || canReject) && (
          <div className="flex flex-col gap-2.5">
            {canApproveRt && (
              <Button
                type="button"
                disabled={isActionLoading}
                onClick={() => handleApprove("approve-rt")}
                className="min-h-12 w-full"
              >
                {isActionLoading ? (
                  <>
                    <Spinner data-icon="inline-start" />
                    Memproses...
                  </>
                ) : (
                  "Setujui (Ketua RT)"
                )}
              </Button>
            )}

            {canApproveRw && (
              <Button
                type="button"
                disabled={isActionLoading}
                onClick={() => handleApprove("approve-rw")}
                className="min-h-12 w-full"
              >
                {isActionLoading ? (
                  <>
                    <Spinner data-icon="inline-start" />
                    Memproses...
                  </>
                ) : surat.status === "APPROVED_RT" ? (
                  "Setujui (Ketua RW)"
                ) : (
                  "Setujui Langsung (Ketua RW)"
                )}
              </Button>
            )}

            {canReject && (
              <Button
                type="button"
                variant="outline"
                disabled={isActionLoading}
                onClick={() => {
                  setRejectError(null);
                  setRejectOpen(true);
                }}
                className="min-h-11 w-full border-destructive text-destructive hover:bg-danger-subtle"
              >
                Tolak Pengajuan
              </Button>
            )}
          </div>
        )}

        {canUpload && (
          <Button
            type="button"
            disabled={isActionLoading}
            onClick={() => {
              setUploadError(null);
              setSelectedFile(null);
              setUploadOpen(true);
            }}
            className="min-h-12 w-full"
          >
            <FileUp />
            Unggah Berkas Surat Selesai
          </Button>
        )}
      </main>

      <Sheet open={rejectOpen} onOpenChange={setRejectOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
        >
          <SheetHeader>
            <SheetTitle>Tolak Pengajuan Surat</SheetTitle>
            <SheetDescription>
              Tuliskan alasan penolakan agar pemohon dapat memperbaiki pengajuannya.
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleRejectSubmit} className="flex flex-col gap-4 px-4 pb-6">
            {rejectError && (
              <Alert variant="destructive">
                <AlertDescription>{rejectError}</AlertDescription>
              </Alert>
            )}

            <Field>
              <FieldLabel htmlFor="reject-reason">Alasan Penolakan</FieldLabel>
              <Textarea
                id="reject-reason"
                rows={3}
                maxLength={300}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Contoh: Keperluan surat belum spesifik atau data KK perlu diperbarui."
              />
            </Field>

            <Button
              type="submit"
              variant="destructive"
              disabled={isActionLoading}
              className="min-h-12 w-full"
            >
              {isActionLoading ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Menolak...
                </>
              ) : (
                "Konfirmasi Tolak Surat"
              )}
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet open={uploadOpen} onOpenChange={setUploadOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
        >
          <SheetHeader>
            <SheetTitle>Unggah Surat Selesai</SheetTitle>
            <SheetDescription>
              Unggah berkas surat yang telah ditandatangani (PDF, JPG, atau PNG, maks. 10MB).
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleUploadSubmit} className="flex flex-col gap-4 px-4 pb-6">
            {uploadError && (
              <Alert variant="destructive">
                <AlertDescription>{uploadError}</AlertDescription>
              </Alert>
            )}

            <Field>
              <FieldLabel htmlFor="surat-file">Pilih Berkas Surat</FieldLabel>
              <Input
                id="surat-file"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                onChange={handleFileChange}
                className="min-h-11 pt-2"
              />
              {selectedFile ? (
                <FieldDescription>
                  Dipilih: {selectedFile.name} ({formatBytes(selectedFile.size)})
                </FieldDescription>
              ) : (
                <FieldDescription>
                  Format yang didukung: PDF, JPG, PNG (maksimal 10MB).
                </FieldDescription>
              )}
            </Field>

            <Button
              type="submit"
              disabled={isActionLoading || !selectedFile}
              className="min-h-12 w-full"
            >
              {isActionLoading ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Mengunggah Berkas...
                </>
              ) : (
                <>
                  <FileUp />
                  Terbitkan &amp; Selesaikan Surat
                </>
              )}
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
