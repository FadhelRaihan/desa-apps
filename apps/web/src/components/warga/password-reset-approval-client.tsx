"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ApproverRole, Role, StatusUbahSandi } from "@prisma/client";
import { CheckCircle2, KeyRound, XCircle } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

export interface PasswordResetItemDto {
  id: string;
  approver_role: ApproverRole;
  status: StatusUbahSandi;
  rejected_reason: string | null;
  created_at: string;
  resolved_at: string | null;
  user: {
    id: string;
    nama_lengkap: string;
    email: string | null;
    role: Role;
    rt: { id: string; nomor_rt: number };
  };
}

interface PasswordResetApprovalClientProps {
  initialItems: PasswordResetItemDto[];
}

const STATUS_BADGE: Record<
  StatusUbahSandi,
  { label: string; variant: "warning" | "success" | "danger" }
> = {
  PENDING: { label: "Menunggu", variant: "warning" },
  APPROVED: { label: "Disetujui", variant: "success" },
  REJECTED: { label: "Ditolak", variant: "danger" },
};

export function PasswordResetApprovalClient({
  initialItems,
}: PasswordResetApprovalClientProps) {
  const router = useRouter();
  const [items, setItems] = useState<PasswordResetItemDto[]>(initialItems);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>();

  async function refresh() {
    const response = await fetch("/api/auth/password-reset-requests");
    const json = (await response.json()) as {
      ok: boolean;
      data?: { items: PasswordResetItemDto[] };
    };
    if (response.ok && json.ok && json.data?.items) {
      setItems(json.data.items);
    }
    router.refresh();
  }

  async function handleResolve(
    requestId: string,
    decision: "APPROVE" | "REJECT"
  ) {
    if (decision === "REJECT" && rejectReason.trim().length < 3) {
      setFeedback({
        type: "destructive",
        message: "Alasan penolakan wajib diisi minimal 3 karakter.",
      });
      return;
    }

    setFeedback(null);
    setBusyId(requestId);
    try {
      const response = await fetch(
        `/api/auth/password-reset-requests/${requestId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            decision,
            ...(decision === "REJECT"
              ? { rejectedReason: rejectReason.trim() }
              : {}),
          }),
        }
      );

      const json = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal memproses permintaan ubah kata sandi.",
        });
        return;
      }

      setRejectingId(null);
      setRejectReason("");
      setFeedback({
        type: "success",
        message:
          decision === "APPROVE"
            ? "Kata sandi berhasil diperbarui dan sesi lama user telah dicabut."
            : "Permintaan ubah kata sandi ditolak.",
      });
      await refresh();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Gagal terhubung ke server. Coba lagi.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-3.5">
      {feedback && (
        <Alert variant={feedback.type}>
          {feedback.type === "success" ? <CheckCircle2 /> : <XCircle />}
          <AlertDescription className="text-xs">
            {feedback.message}
          </AlertDescription>
        </Alert>
      )}

      {items.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <KeyRound />
            </EmptyMedia>
            <EmptyTitle className="text-sm">
              Belum ada permintaan ubah kata sandi
            </EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-3.5">
          {items.map((item) => {
            const badge = STATUS_BADGE[item.status];
            return (
              <Card key={item.id} className="gap-3 py-4">
                <CardHeader className="flex-row items-start justify-between gap-2 px-4">
                  <div className="flex flex-col gap-0.5">
                    <CardTitle className="text-sm">
                      {item.user.nama_lengkap}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {item.user.email ?? "-"}
                    </CardDescription>
                    <p className="pt-0.5 text-[11px] font-semibold text-muted-foreground">
                      Role: {item.user.role} · RT{" "}
                      {String(item.user.rt.nomor_rt).padStart(2, "0")} · Jalur:{" "}
                      {item.approver_role}
                    </p>
                  </div>
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                </CardHeader>

                {item.status === "REJECTED" && item.rejected_reason && (
                  <CardContent className="px-4">
                    <Alert variant="destructive">
                      <XCircle />
                      <AlertDescription className="text-xs">
                        <strong>Alasan ditolak:</strong> {item.rejected_reason}
                      </AlertDescription>
                    </Alert>
                  </CardContent>
                )}

                {item.status === "PENDING" && (
                  <CardFooter className="flex-col gap-2 px-4">
                    <Button
                      type="button"
                      size="lg"
                      disabled={busyId === item.id}
                      onClick={() => handleResolve(item.id, "APPROVE")}
                      className="w-full"
                    >
                      {busyId === item.id ? (
                        <Spinner data-icon="inline-start" />
                      ) : (
                        <CheckCircle2 data-icon="inline-start" />
                      )}
                      <span>
                        {busyId === item.id
                          ? "Memproses..."
                          : "Setujui Kata Sandi Baru"}
                      </span>
                    </Button>

                    {rejectingId === item.id ? (
                      <div className="flex w-full flex-col gap-2.5 rounded-lg border border-danger-subtle-border bg-danger-subtle p-3">
                        <Field>
                          <FieldLabel
                            htmlFor={`pw-reason-${item.id}`}
                            className="text-xs text-danger-subtle-foreground"
                          >
                            Alasan Penolakan (Wajib)
                          </FieldLabel>
                          <Textarea
                            id={`pw-reason-${item.id}`}
                            rows={2}
                            value={rejectReason}
                            onChange={(event) =>
                              setRejectReason(event.target.value)
                            }
                            placeholder="Tulis alasan penolakan..."
                            className="bg-background text-xs"
                          />
                        </Field>
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setRejectingId(null);
                              setRejectReason("");
                            }}
                          >
                            Batal
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={busyId === item.id}
                            onClick={() => handleResolve(item.id, "REJECT")}
                          >
                            Konfirmasi Tolak
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        disabled={busyId === item.id}
                        onClick={() => {
                          setRejectingId(item.id);
                          setRejectReason("");
                        }}
                        className="w-full text-destructive hover:bg-danger-subtle hover:text-destructive"
                      >
                        <XCircle data-icon="inline-start" />
                        <span>Tolak Permintaan</span>
                      </Button>
                    )}
                  </CardFooter>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
