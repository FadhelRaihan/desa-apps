"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, MapPin, Plus, Trash2, XCircle } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import type { RtWithStatsDto } from "@/services/rt.service";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";

interface KelolaRtClientProps {
  initialRts: RtWithStatsDto[];
}

function suggestNextRtNumber(rts: RtWithStatsDto[]): string {
  if (rts.length === 0) {
    return "1";
  }
  const maxNomor = Math.max(...rts.map((r) => r.nomor_rt));
  return String(Math.min(99, maxNomor + 1));
}

export function KelolaRtClient({ initialRts }: KelolaRtClientProps) {
  const router = useRouter();
  const [rts, setRts] = useState<RtWithStatsDto[]>(initialRts);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [nomorRtInput, setNomorRtInput] = useState(() =>
    suggestNextRtNumber(initialRts)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>();

  async function refreshRts() {
    const response = await fetch("/api/rt?withStats=1");
    const json = (await response.json()) as {
      ok: boolean;
      data?: { rts: RtWithStatsDto[] };
    };
    if (response.ok && json.ok && json.data?.rts) {
      setRts(json.data.rts);
      setNomorRtInput(suggestNextRtNumber(json.data.rts));
    }
    router.refresh();
  }

  async function handleCreateRt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    const parsedNomor = Number(nomorRtInput);
    if (!Number.isInteger(parsedNomor) || parsedNomor < 1 || parsedNomor > 99) {
      setFeedback({
        type: "destructive",
        message: "Nomor RT harus berupa angka bulat antara 1 sampai 99.",
      });
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch("/api/rt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nomorRt: parsedNomor }),
      });
      const json = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal menambahkan wilayah RT.",
        });
        return;
      }

      setSheetOpen(false);
      setFeedback({
        type: "success",
        message: `RT ${String(parsedNomor).padStart(2, "0")} berhasil ditambahkan.`,
      });
      await refreshRts();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteRt(rt: RtWithStatsDto) {
    if (confirmDeleteId !== rt.id) {
      setConfirmDeleteId(rt.id);
      return;
    }

    setDeletingId(rt.id);
    setFeedback(null);
    try {
      const response = await fetch(`/api/rt/${rt.id}`, {
        method: "DELETE",
      });
      const json = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal menghapus wilayah RT.",
        });
        return;
      }

      setConfirmDeleteId(null);
      setFeedback({
        type: "success",
        message: `RT ${String(rt.nomor_rt).padStart(2, "0")} berhasil dihapus.`,
      });
      await refreshRts();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Total terdaftar: <strong>{rts.length} wilayah RT</strong>
        </p>

        <Sheet
          open={sheetOpen}
          onOpenChange={(open) => {
            if (!open && isSaving) return;
            setSheetOpen(open);
            if (open) {
              setNomorRtInput(suggestNextRtNumber(rts));
            }
          }}
        >
          <SheetTrigger asChild>
            <Button size="sm">
              <Plus data-icon="inline-start" />
              <span>Tambah RT</span>
            </Button>
          </SheetTrigger>
          <SheetContent
            side="bottom"
            className="mx-auto max-w-md overflow-y-auto rounded-t-2xl"
          >
            <SheetHeader className="text-left">
              <SheetTitle>Tambah Wilayah RT</SheetTitle>
              <SheetDescription>
                RT baru akan otomatis tersedia di formulir pendaftaran warga dan pemetaan sirine.
              </SheetDescription>
            </SheetHeader>
            <form
              onSubmit={handleCreateRt}
              className="flex flex-col gap-4 px-4 pb-6"
            >
              <Field>
                <FieldLabel htmlFor="nomor-rt-input">Nomor RT (1–99)</FieldLabel>
                <Input
                  id="nomor-rt-input"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={99}
                  required
                  value={nomorRtInput}
                  onChange={(e) => setNomorRtInput(e.target.value)}
                  placeholder="Contoh: 5"
                />
                <FieldDescription>
                  Otomatis diformat menjadi RT{" "}
                  {String(Number(nomorRtInput) || 0).padStart(2, "0")}.
                </FieldDescription>
              </Field>

              <Button
                type="submit"
                disabled={isSaving}
                className="min-h-11 w-full"
              >
                {isSaving ? (
                  <>
                    <Spinner data-icon="inline-start" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <span>Simpan Wilayah RT</span>
                )}
              </Button>
            </form>
          </SheetContent>
        </Sheet>
      </div>

      {feedback && (
        <Alert variant={feedback.type}>
          {feedback.type === "success" ? <CheckCircle2 /> : <XCircle />}
          <AlertDescription className="text-xs">
            {feedback.message}
          </AlertDescription>
        </Alert>
      )}

      {rts.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MapPin />
            </EmptyMedia>
            <EmptyTitle className="text-sm">Belum ada wilayah RT</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-2.5">
          {rts.map((rt) => (
            <Card key={rt.id} className="gap-2 py-3">
              <CardHeader className="flex-row items-start justify-between gap-2 px-4">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <CardTitle className="text-sm">
                    RT {String(rt.nomor_rt).padStart(2, "0")}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Ketua RT: {rt.ketua_rt_name ?? "Belum ditetapkan"}
                  </CardDescription>
                </div>

                {rt.can_delete && (
                  <Button
                    type="button"
                    variant={confirmDeleteId === rt.id ? "destructive" : "ghost"}
                    size="sm"
                    disabled={deletingId === rt.id}
                    onClick={() => handleDeleteRt(rt)}
                    className="shrink-0"
                  >
                    {deletingId === rt.id ? (
                      <Spinner />
                    ) : (
                      <Trash2 className="size-4" />
                    )}
                    {confirmDeleteId === rt.id && (
                      <span className="text-xs">Yakin?</span>
                    )}
                  </Button>
                )}
              </CardHeader>

              <CardContent className="flex flex-wrap gap-1.5 px-4">
                <Badge variant="info">{rt.kk_count} KK</Badge>
                <Badge variant="outline">{rt.user_count} Warga</Badge>
                <Badge variant="outline">
                  {rt.sirene_device_count} Sirine
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
