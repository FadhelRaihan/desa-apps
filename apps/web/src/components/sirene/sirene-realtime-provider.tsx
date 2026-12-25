"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { io, type Socket } from "socket.io-client";
import { Power, Siren, Volume2, VolumeX } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { formatDateTimeId } from "@/lib/format-surat";
import {
  startAlarmSound,
  stopAlarmSound,
  unlockAlarmAudio,
} from "@/lib/sirene-audio";
import type { ActiveSireneDto } from "@/services/sirene.service";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

interface SireneUpdateEvent {
  action: "ACTIVATE" | "DEACTIVATE";
  rtId: string;
  triggeredByName?: string;
  timestamp: string;
  hardwareWarning?: string;
}

interface SireneRealtimeContextValue {
  activeAlarm: ActiveSireneDto | null;
  rtNomor: number;
  markActivatedLocally: (
    alarm: ActiveSireneDto,
    hardwareWarning?: string | null
  ) => void;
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

function isLocalHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

function resolveSocketEndpoint(realtimeUrl: string | null): {
  origin: string;
  path: string;
} {
  const browserUrl = new URL(window.location.href);

  if (realtimeUrl && realtimeUrl.trim().length > 0) {
    try {
      const parsed = new URL(realtimeUrl.trim());
      const pointsToLocal = isLocalHostname(parsed.hostname);
      const browserIsLocal = isLocalHostname(browserUrl.hostname);

      // Abaikan URL localhost jika aplikasi diakses lewat domain staging/produksi
      if (!pointsToLocal || browserIsLocal) {
        const prefix = parsed.pathname.replace(/\/+$/, "");
        if (parsed.origin === browserUrl.origin && prefix === "") {
          return { origin: parsed.origin, path: "/ws/socket.io" };
        }
        return {
          origin: parsed.origin,
          path: `${prefix}/socket.io`,
        };
      }
    } catch {
      // Fallback ke origin aktif jika URL env tidak valid
    }
  }

  return {
    origin: browserUrl.origin,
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
  const [hardwareWarning, setHardwareWarning] = useState<string | null>(null);
  const [overlayHidden, setOverlayHidden] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [isSocketConnected, setIsSocketConnected] = useState(false);
  const [deactivateError, setDeactivateError] = useAutoDismissFeedback<string>();

  const activeAlarmIdRef = useRef<string | null>(initialActive?.id ?? null);
  useEffect(() => {
    activeAlarmIdRef.current = activeAlarm?.id ?? null;
  }, [activeAlarm]);

  const activateAlarmUi = useCallback(
    async (alarm: ActiveSireneDto, warning?: string | null) => {
      setActiveAlarm(alarm);
      setHardwareWarning(warning ?? null);
      setOverlayHidden(false);
      setDeactivateError(null);

      try {
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          navigator.vibrate([400, 200, 400, 200, 600]);
        }
      } catch {
        // Abaikan jika browser/WebView memblokir getar
      }

      const started = await startAlarmSound();
      setAudioBlocked(!started);
    },
    [setDeactivateError]
  );

  const clearAlarmUi = useCallback(() => {
    stopAlarmSound();
    setAudioBlocked(false);
    setActiveAlarm(null);
    setHardwareWarning(null);
    setOverlayHidden(false);
  }, []);

  const syncActiveStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/sirene/status", {
        cache: "no-store",
      });
      if (!response.ok) {
        return;
      }
      const json = (await response.json()) as {
        ok: boolean;
        data?: { active: ActiveSireneDto | null };
      };
      if (!json.ok || !json.data) {
        return;
      }

      const serverActive = json.data.active;
      const currentId = activeAlarmIdRef.current;

      if (serverActive && serverActive.id !== currentId) {
        await activateAlarmUi(serverActive);
        router.refresh();
      } else if (!serverActive && currentId !== null) {
        clearAlarmUi();
        router.refresh();
      }
    } catch {
      // Abaikan kegagalan jaringan sementara saat sinkronisasi
    }
  }, [activateAlarmUi, clearAlarmUi, router]);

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

  // Buka kunci AudioContext seawal mungkin saat user menyentuh layar pertama kali
  useEffect(() => {
    const handleFirstInteraction = () => {
      void unlockAlarmAudio();
    };
    window.addEventListener("pointerdown", handleFirstInteraction, {
      once: true,
      passive: true,
    });
    window.addEventListener("touchstart", handleFirstInteraction, {
      once: true,
      passive: true,
    });
    return () => {
      window.removeEventListener("pointerdown", handleFirstInteraction);
      window.removeEventListener("touchstart", handleFirstInteraction);
    };
  }, []);

  useEffect(() => {
    const endpoint = resolveSocketEndpoint(realtimeUrl);
    const socket: Socket = io(endpoint.origin, {
      path: endpoint.path,
      auth: { rtId },
      transports: ["polling", "websocket"],
      reconnection: true,
      reconnectionDelay: 1500,
    });

    socket.on("connect", () => {
      setIsSocketConnected(true);
      void syncActiveStatus();
    });

    socket.on("disconnect", () => {
      setIsSocketConnected(false);
    });

    socket.on("connect_error", () => {
      setIsSocketConnected(false);
    });

    socket.on("sirene:update", (payload: SireneUpdateEvent) => {
      if (!payload || payload.rtId !== rtId) {
        return;
      }

      if (payload.action === "ACTIVATE") {
        void activateAlarmUi(
          {
            id: `rt-${payload.rtId}-${payload.timestamp}`,
            rt_id: payload.rtId,
            rt_nomor: rtNomor,
            triggered_by_name: payload.triggeredByName ?? "Warga/Pengurus RT",
            triggered_at: payload.timestamp,
          },
          payload.hardwareWarning
        );
        router.refresh();
      } else if (payload.action === "DEACTIVATE") {
        clearAlarmUi();
        router.refresh();
      }
    });

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void syncActiveStatus();
      }
    };
    const handleOnline = () => {
      void syncActiveStatus();
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);
    window.addEventListener("online", handleOnline);

    return () => {
      socket.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      window.removeEventListener("online", handleOnline);
      stopAlarmSound();
    };
  }, [
    activateAlarmUi,
    clearAlarmUi,
    realtimeUrl,
    router,
    rtId,
    rtNomor,
    syncActiveStatus,
  ]);

  // Jaring pengaman polling 4 detik HANYA saat WebSocket terputus (atau alarm sedang aktif untuk jaga-jaga)
  useEffect(() => {
    if (isSocketConnected && !activeAlarm) {
      return;
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void syncActiveStatus();
      }
    }, 4000);

    return () => window.clearInterval(interval);
  }, [activeAlarm, isSocketConnected, syncActiveStatus]);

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

      clearAlarmUi();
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
        markActivatedLocally: (alarm, warning) => {
          void activateAlarmUi(alarm, warning);
        },
        markDeactivatedLocally: () => {
          clearAlarmUi();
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

            {hardwareWarning && (
              <Alert variant="warning" className="w-full text-left">
                <AlertDescription className="text-xs">
                  <strong>Catatan Perangkat:</strong> {hardwareWarning}
                </AlertDescription>
              </Alert>
            )}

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
