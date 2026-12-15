"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { io, type Socket } from "socket.io-client";
import { Power, Siren, Volume2, VolumeX } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { formatDateTimeId } from "@/lib/format-surat";
import { startAlarmSound, stopAlarmSound } from "@/lib/sirene-audio";
import type { ActiveSireneDto } from "@/services/sirene.service";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

interface SireneUpdateEvent {
  action: "ACTIVATE" | "DEACTIVATE";
  rtId: string;
  triggeredByName?: string;
  timestamp: string;
}

interface SireneRealtimeContextValue {
  activeAlarm: ActiveSireneDto | null;
  rtNomor: number;
  markActivatedLocally: (alarm: ActiveSireneDto) => void;
  markDeactivatedLocally: () => void;
  reopenOverlay: () => void;
}

const SireneRealtimeContext = createContext<SireneRealtimeContextValue | null>(
  null
);

export function useSireneRealtime() {
  return useContext(SireneRealtimeContext);
}

interface SireneRealtimeProviderProps {
  rtId: string;
  rtNomor: number;
  realtimeUrl: string | null;
  initialActive: ActiveSireneDto | null;
  children: ReactNode;
}

function resolveSocketEndpoint(realtimeUrl: string | null): {
  origin: string;
  path: string;
} {
  if (realtimeUrl && realtimeUrl.trim().length > 0) {
    try {
      const parsed = new URL(realtimeUrl.trim());
      const prefix = parsed.pathname.replace(/\/+$/, "");
      return {
        origin: parsed.origin,
        path: `${prefix}/socket.io`,
      };
    } catch {
      // Fallback ke origin aktif jika URL env tidak valid
    }
  }

  return {
    origin: window.location.origin,
    path: "/ws/socket.io",
  };
}

export function SireneRealtimeProvider({
  rtId,
  rtNomor,
  realtimeUrl,
  initialActive,
  children,
}: SireneRealtimeProviderProps) {
  const router = useRouter();
  const [activeAlarm, setActiveAlarm] = useState<ActiveSireneDto | null>(
    initialActive
  );
  const [overlayHidden, setOverlayHidden] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [deactivateError, setDeactivateError] = useAutoDismissFeedback<string>();

  const activateAlarmUi = useCallback(async (alarm: ActiveSireneDto) => {
    setActiveAlarm(alarm);
    setOverlayHidden(false);
    setDeactivateError(null);

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([400, 200, 400, 200, 600]);
    }

    const started = await startAlarmSound();
    setAudioBlocked(!started);
  }, [setDeactivateError]);

  useEffect(() => {
    setActiveAlarm(initialActive);
    if (initialActive) {
      void startAlarmSound().then((started) => {
        setAudioBlocked(!started);
      });
    } else {
      stopAlarmSound();
      setAudioBlocked(false);
    }
  }, [initialActive]);

  useEffect(() => {
    const endpoint = resolveSocketEndpoint(realtimeUrl);
    const socket: Socket = io(endpoint.origin, {
      path: endpoint.path,
      auth: { rtId },
      transports: ["websocket", "polling"],
    });

    socket.on("sirene:update", (payload: SireneUpdateEvent) => {
      if (!payload || payload.rtId !== rtId) {
        return;
      }

      if (payload.action === "ACTIVATE") {
        void activateAlarmUi({
          id: `rt-${payload.rtId}-${payload.timestamp}`,
          rt_id: payload.rtId,
          rt_nomor: rtNomor,
          triggered_by_name: payload.triggeredByName ?? "Warga/Pengurus RT",
          triggered_at: payload.timestamp,
        });
        router.refresh();
      } else if (payload.action === "DEACTIVATE") {
        stopAlarmSound();
        setAudioBlocked(false);
        setActiveAlarm(null);
        setOverlayHidden(false);
        router.refresh();
      }
    });

    return () => {
      socket.disconnect();
      stopAlarmSound();
    };
  }, [activateAlarmUi, realtimeUrl, router, rtId, rtNomor]);

  async function handleEnableSound() {
    const started = await startAlarmSound();
    setAudioBlocked(!started);
  }

  function handleDismissOverlayLocally() {
    stopAlarmSound();
    setAudioBlocked(false);
    setOverlayHidden(true);
  }

  async function handleDeactivateSirene() {
    setIsDeactivating(true);
    setDeactivateError(null);
    try {
      const response = await fetch("/api/sirene/deactivate", {
        method: "POST",
      });
      const json = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setDeactivateError(json.error ?? "Gagal mematikan sirine darurat.");
        return;
      }

      stopAlarmSound();
      setAudioBlocked(false);
      setActiveAlarm(null);
      setOverlayHidden(false);
      router.refresh();
    } catch {
      setDeactivateError("Tidak dapat terhubung ke server.");
    } finally {
      setIsDeactivating(false);
    }
  }

  const rtLabel = String(activeAlarm?.rt_nomor ?? rtNomor).padStart(2, "0");

  return (
    <SireneRealtimeContext.Provider
      value={{
        activeAlarm,
        rtNomor,
        markActivatedLocally: (alarm) => {
          void activateAlarmUi(alarm);
        },
        markDeactivatedLocally: () => {
          stopAlarmSound();
          setAudioBlocked(false);
          setActiveAlarm(null);
          setOverlayHidden(false);
        },
        reopenOverlay: () => {
          setOverlayHidden(false);
          void startAlarmSound().then((started) => {
            setAudioBlocked(!started);
          });
        },
      }}
    >
      {children}

      {activeAlarm && !overlayHidden && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="sirene-overlay-title"
          className="fixed inset-0 z-[100] mx-auto flex max-w-md flex-col justify-between bg-destructive px-5 py-8 text-white animate-in fade-in-0 duration-200"
        >
          <div className="flex flex-col items-center gap-4 pt-6 text-center">
            <div className="flex size-24 animate-pulse items-center justify-center rounded-full border-4 border-white/40 bg-white/15">
              <Siren className="size-12 text-white" strokeWidth={2.2} />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold tracking-widest uppercase text-white/90">
                Peringatan Darurat Warga
              </span>
              <h2
                id="sirene-overlay-title"
                className="text-lg font-extrabold tracking-tight"
              >
                SIRINE RT {rtLabel} AKTIF
              </h2>
              <p className="text-sm text-white/90">
                Diaktifkan oleh{" "}
                <strong>{activeAlarm.triggered_by_name}</strong>
              </p>
              <p className="text-xs text-white/80">
                {formatDateTimeId(activeAlarm.triggered_at)}
              </p>
            </div>

            {audioBlocked && (
              <Button
                type="button"
                size="lg"
                onClick={handleEnableSound}
                className="mt-2 min-h-12 w-full bg-white text-destructive hover:bg-white/90"
              >
                <Volume2 className="size-5" />
                <span>Aktifkan Suara Alarm</span>
              </Button>
            )}

            {deactivateError && (
              <Alert variant="warning" className="w-full text-left">
                <AlertDescription className="text-xs">
                  {deactivateError}
                </AlertDescription>
              </Alert>
            )}
          </div>

          <div className="flex flex-col gap-2.5 pb-[env(safe-area-inset-bottom)]">
            <Button
              type="button"
              size="lg"
              disabled={isDeactivating}
              onClick={handleDeactivateSirene}
              className="min-h-14 w-full bg-white text-sm font-bold text-destructive hover:bg-white/90"
            >
              {isDeactivating ? (
                <>
                  <Spinner data-icon="inline-start" />
                  <span>Mematikan Sirine...</span>
                </>
              ) : (
                <>
                  <Power className="size-5" />
                  <span>Matikan Sirine RT {rtLabel}</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="lg"
              disabled={isDeactivating}
              onClick={handleDismissOverlayLocally}
              className="min-h-11 w-full text-white hover:bg-white/15 hover:text-white"
            >
              <VolumeX className="size-4" />
              <span>Bisukan di HP Ini Saja</span>
            </Button>
          </div>
        </div>
      )}
    </SireneRealtimeContext.Provider>
  );
}
