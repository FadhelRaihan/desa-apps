"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, History, Power, Radio, Siren } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { unlockAlarmAudio } from "@/lib/sirene-audio";
import type {
  HardwareDispatchSummary,
  RtSireneHealthSummaryDto,
  SireneLogDto,
} from "@/services/sirene.service";
import { useSireneRealtime } from "@/components/sirene/sirene-realtime-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";

const HOLD_DURATION_MS = 3000;
const RING_RADIUS = 42;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

interface SireneTriggerCardProps {
  canManageDevices?: boolean;
  deviceSummary: RtSireneHealthSummaryDto;
}

export function SireneTriggerCard({
  canManageDevices = false,
  deviceSummary,
}: SireneTriggerCardProps) {
  const router = useRouter();
  const realtime = useSireneRealtime();
  const activeAlarm = realtime?.activeAlarm ?? null;

  const [isHolding, setIsHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isTriggering, setIsTriggering] = useState(false);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive" | "info";
    message: string;
  }>();

  const holdStartRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  function cancelHold() {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    holdStartRef.current = null;
    setIsHolding(false);
    setHoldProgress(0);
  }

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const hasDevices = deviceSummary.totalDevices > 0;
  const hasOfflineDevices = deviceSummary.offlineDevices > 0;

  function startHold() {
    if (confirmOpen || isTriggering || activeAlarm) {
      return;
    }

    if (!hasDevices) {
      setFeedback({
        type: "destructive",
        message:
          "Belum ada perangkat sirine yang terhubung di RT ini. Hubungi pengurus RT/RW untuk memasangkan perangkat terlebih dahulu.",
      });
      return;
    }

    void unlockAlarmAudio();
    setFeedback(null);
    setIsHolding(true);
    holdStartRef.current = performance.now();

    const step = (now: number) => {
      if (holdStartRef.current === null) {
        return;
      }
      const elapsed = now - holdStartRef.current;
      const ratio = Math.min(1, elapsed / HOLD_DURATION_MS);
      setHoldProgress(ratio);

      if (ratio >= 1) {
        cancelHold();
        setConfirmOpen(true);
        return;
      }

      rafRef.current = window.requestAnimationFrame(step);
    };

    rafRef.current = window.requestAnimationFrame(step);
  }

  async function handleConfirmTrigger() {
    await unlockAlarmAudio();
    setIsTriggering(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/sirene/trigger", {
        method: "POST",
      });
      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
        data?: {
          log: SireneLogDto;
          hardware: HardwareDispatchSummary;
        };
      };

      if (!response.ok || !json.ok || !json.data) {
        setConfirmOpen(false);
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal menyalakan sirine darurat.",
        });
        return;
      }

      setConfirmOpen(false);
      const hw = json.data.hardware;
      realtime?.markActivatedLocally(
        {
          id: json.data.log.id,
          rt_id: json.data.log.rt_id,
          rt_nomor: json.data.log.rt_nomor,
          triggered_by_name: json.data.log.triggered_by.nama_lengkap,
          triggered_at: json.data.log.triggered_at,
        },
        hw.warningMessage
      );

      if (hw.failedDevices > 0) {
        setFeedback({
          type: "destructive",
          message:
            hw.warningMessage ??
            `Alarm HP aktif, namun ${hw.failedDevices}/${hw.totalDevices} perangkat fisik terputus.`,
        });
      } else if (hw.totalDevices > 0 && hw.tuyaConfigured) {
        setFeedback({
          type: "success",
          message: `Sirine aktif (${hw.succeededDevices}/${hw.totalDevices} Smart Breaker menyala).`,
        });
      } else {
        setFeedback({
          type: "success",
          message: "Sirine darurat aktif dan disiarkan ke seluruh warga RT.",
        });
      }

      router.refresh();
    } catch {
      setConfirmOpen(false);
      setFeedback({
        type: "destructive",
        message: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setIsTriggering(false);
    }
  }

  async function handleDeactivateFromCard() {
    setIsDeactivating(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/sirene/deactivate", {
        method: "POST",
      });
      const json = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal mematikan sirine darurat.",
        });
        return;
      }
      realtime?.markDeactivatedLocally();
      setFeedback({
        type: "info",
        message: "Sirine darurat RT telah dimatikan.",
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setIsDeactivating(false);
    }
  }

  const remainingSeconds = Math.max(
    1,
    Math.ceil((HOLD_DURATION_MS * (1 - holdProgress)) / 1000)
  );
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - holdProgress);

  return (
    <div className="flex flex-col gap-2.5">
      {feedback && (
        <Alert variant={feedback.type}>
          <AlertDescription className="text-xs">
            {feedback.message}
          </AlertDescription>
        </Alert>
      )}

      <Card className="border-danger-subtle-border bg-danger-subtle py-4 text-center">
        <CardContent className="flex flex-col items-center gap-3 px-4">
          {activeAlarm ? (
            <>
              <Badge variant="danger" className="animate-pulse">
                SIRINE RT {String(activeAlarm.rt_nomor).padStart(2, "0")} SEDANG AKTIF
              </Badge>
              <div className="flex flex-col gap-1">
                <CardTitle className="text-sm text-destructive">
                  Diaktifkan oleh {activeAlarm.triggered_by_name}
                </CardTitle>
                <CardDescription className="text-xs text-danger-subtle-foreground">
                  Alarm darurat sedang berstatus aktif di wilayah RT Anda.
                </CardDescription>
              </div>
              <div className="grid w-full grid-cols-2 gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => realtime?.reopenOverlay()}
                  className="min-h-10 bg-background"
                >
                  <Siren className="size-4" />
                  <span>Layar Darurat</span>
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={isDeactivating}
                  onClick={handleDeactivateFromCard}
                  className="min-h-10"
                >
                  {isDeactivating ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <Power className="size-4" />
                  )}
                  <span>Matikan</span>
                </Button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                aria-label="Tahan tombol 3 detik untuk menyalakan sirine darurat"
                onPointerDown={startHold}
                onPointerUp={cancelHold}
                onPointerLeave={cancelHold}
                onPointerCancel={cancelHold}
                onContextMenu={(event) => event.preventDefault()}
                className="relative flex size-24 touch-none select-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-destructive active:scale-95 transition-transform"
              >
                <svg
                  viewBox="0 0 96 96"
                  className="absolute inset-0 size-24 -rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="48"
                    cy="48"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4"
                    className="text-danger-subtle-border"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={strokeDashoffset}
                    className="text-destructive transition-[stroke-dashoffset] duration-75"
                  />
                </svg>

                <span className="flex size-[4.25rem] items-center justify-center rounded-full bg-destructive text-white shadow-md">
                  {isHolding ? (
                    <span className="text-base font-extrabold tabular-nums">
                      {remainingSeconds}
                    </span>
                  ) : (
                    <Siren className="size-7" strokeWidth={2.2} />
                  )}
                </span>
              </button>

              <div className="flex flex-col items-center gap-1">
                <CardTitle className="text-sm">
                  {isHolding
                    ? `Tahan ${remainingSeconds} detik lagi...`
                    : "Sirine Darurat"}
                </CardTitle>
                <Badge
                  variant={
                    !hasDevices
                      ? "danger"
                      : hasOfflineDevices
                        ? "warning"
                        : "success"
                  }
                >
                  {!hasDevices
                    ? "Belum Ada Perangkat Terhubung"
                    : hasOfflineDevices
                      ? `${deviceSummary.onlineDevices}/${deviceSummary.totalDevices} Online · ${deviceSummary.offlineDevices} Terputus`
                      : `${deviceSummary.onlineDevices} Perangkat Siaga`}
                </Badge>
                <CardDescription className="text-xs text-danger-subtle-foreground">
                  {!hasDevices
                    ? "Hubungi pengurus RT/RW untuk mendaftarkan perangkat."
                    : "Tahan tombol selama 3 detik saat kondisi darurat."}
                </CardDescription>
              </div>
            </>
          )}

          <div className="flex w-full items-center justify-center gap-4 border-t border-danger-subtle-border/60 pt-2.5 text-xs">
            <Link
              href="/sirine/riwayat"
              className="inline-flex items-center gap-1.5 font-medium text-foreground/80 hover:text-primary"
            >
              <History className="size-3.5" />
              <span>Riwayat Sirine</span>
            </Link>
            {canManageDevices && (
              <>
                <span className="text-border">|</span>
                <Link
                  href="/profil/sirine"
                  className="inline-flex items-center gap-1.5 font-medium text-foreground/80 hover:text-primary"
                >
                  <Radio className="size-3.5" />
                  <span>Perangkat IoT</span>
                </Link>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open && isTriggering) return;
          setConfirmOpen(open);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-left">
            <DialogTitle className="text-base text-destructive">
              Konfirmasi Sirine Darurat
            </DialogTitle>
            <DialogDescription className="text-xs">
              Sirine akan berbunyi di seluruh HP warga RT Anda dan menyalakan perangkat Smart Breaker yang terhubung.
            </DialogDescription>
          </DialogHeader>

          <Alert variant="warning">
            <AlertTriangle />
            <AlertDescription className="text-xs">
              Riwayat penyalaan sirine dicatat. Jangan membuat laporan palsu.
            </AlertDescription>
          </Alert>

          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button
              type="button"
              variant="destructive"
              disabled={isTriggering}
              onClick={handleConfirmTrigger}
              className="min-h-12 w-full font-semibold"
            >
              {isTriggering ? (
                <>
                  <Spinner data-icon="inline-start" />
                  <span>Menyalakan Sirine...</span>
                </>
              ) : (
                <>
                  <Siren className="size-4" />
                  <span>Ya, Nyalakan Sirine Sekarang</span>
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isTriggering}
              onClick={() => setConfirmOpen(false)}
              className="min-h-11 w-full"
            >
              Batal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
