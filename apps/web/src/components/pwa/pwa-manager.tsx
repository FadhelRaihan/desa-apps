"use client";

import { useEffect, useState } from "react";
import { Bell, Info, WifiOff, X } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";

const PUSH_DISMISS_KEY = "desa_push_prompt_dismissed";
const IOS_DISMISS_KEY = "desa_ios_audio_banner_dismissed";

interface PwaManagerProps {
  vapidPublicKey: string | null;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function syncSubscriptionWithServer(subscription: PushSubscription) {
  const json = subscription.toJSON();
  const endpoint = subscription.endpoint;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;

  if (!endpoint || !p256dh || !auth) {
    return;
  }

  await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint,
      keys: { p256dh, auth },
    }),
  });
}

export function PwaManager({ vapidPublicKey }: PwaManagerProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [isIos, setIsIos] = useState(false);
  const [iosDismissed, setIosDismissed] = useState(true);
  const [pushDismissed, setPushDismissed] = useState(true);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [pushSupported, setPushSupported] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [errorMsg, setErrorMsg] = useAutoDismissFeedback<string>();

  useEffect(() => {
    setIsMounted(true);
    setIsOnline(navigator.onLine);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const ua = navigator.userAgent;
    const detectedIos =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setIsIos(detectedIos);

    try {
      setIosDismissed(window.localStorage.getItem(IOS_DISMISS_KEY) === "1");
      setPushDismissed(window.localStorage.getItem(PUSH_DISMISS_KEY) === "1");
    } catch {
      setIosDismissed(false);
      setPushDismissed(false);
    }

    const hasPushSupport =
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;
    setPushSupported(hasPushSupport);

    if ("Notification" in window) {
      setPermission(Notification.permission);
    }

    let hadController = false;
    let refreshing = false;
    const handleControllerChange = () => {
      if (!hadController || refreshing) {
        return;
      }
      refreshing = true;
      window.location.reload();
    };

    if ("serviceWorker" in navigator) {
      hadController = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.addEventListener(
        "controllerchange",
        handleControllerChange
      );

      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then(async (registration) => {
          void registration.update().catch(() => {});
          if (
            hasPushSupport &&
            vapidPublicKey &&
            typeof Notification !== "undefined" &&
            Notification.permission === "granted"
          ) {
            const existing = await registration.pushManager.getSubscription();
            if (existing) {
              await syncSubscriptionWithServer(existing);
            } else {
              const sub = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
              });
              await syncSubscriptionWithServer(sub);
            }
          }
        })
        .catch(() => {
          // Abaikan kegagalan registrasi SW di mode browser tidak didukung
        });
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener(
          "controllerchange",
          handleControllerChange
        );
      }
    };
  }, [vapidPublicKey]);

  async function handleEnableNotifications() {
    if (!vapidPublicKey || !pushSupported) {
      return;
    }

    setErrorMsg(null);
    setIsSubscribing(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted") {
        setPushDismissed(true);
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      const subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        }));

      await syncSubscriptionWithServer(subscription);
    } catch {
      setErrorMsg("Gagal mengaktifkan notifikasi di perangkat ini.");
    } finally {
      setIsSubscribing(false);
    }
  }

  function handleDismissPushPrompt() {
    setPushDismissed(true);
    try {
      window.localStorage.setItem(PUSH_DISMISS_KEY, "1");
    } catch {
      // Abaikan kegagalan akses localStorage
    }
  }

  function handleDismissIosBanner() {
    setIosDismissed(true);
    try {
      window.localStorage.setItem(IOS_DISMISS_KEY, "1");
    } catch {
      // Abaikan kegagalan akses localStorage
    }
  }

  if (!isMounted) {
    return null;
  }

  const showOffline = !isOnline;
  const showIosBanner = isIos && !iosDismissed;
  const showPushPrompt =
    pushSupported &&
    Boolean(vapidPublicKey) &&
    permission === "default" &&
    !pushDismissed;

  if (!showOffline && !showIosBanner && !showPushPrompt && !errorMsg) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2 px-4 pt-3">
      {showOffline && (
        <Alert variant="warning">
          <WifiOff />
          <AlertTitle>Mode Offline</AlertTitle>
          <AlertDescription>
            Koneksi internet terputus. Hanya halaman yang sudah tersimpan yang dapat dibuka.
          </AlertDescription>
        </Alert>
      )}

      {showPushPrompt && (
        <Card className="border-info-border bg-info py-3">
          <CardContent className="flex flex-col gap-2.5 px-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Bell className="size-4" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-info-foreground">
                    Aktifkan Notifikasi Warga
                  </span>
                  <span className="text-xs text-info-foreground/90">
                    Agar Anda menerima kabar surat selesai, berita RW, dan sirine darurat seketika.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDismissPushPrompt}
                aria-label="Tutup ajakan notifikasi"
                className="shrink-0 p-1 text-info-foreground/70 hover:text-info-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                disabled={isSubscribing}
                onClick={handleEnableNotifications}
                className="min-h-10 flex-1"
              >
                {isSubscribing ? (
                  <>
                    <Spinner data-icon="inline-start" />
                    Mengaktifkan...
                  </>
                ) : (
                  "Aktifkan Notifikasi"
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDismissPushPrompt}
                className="min-h-10"
              >
                Nanti
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {errorMsg && (
        <Alert variant="destructive">
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      )}

      {showIosBanner && (
        <Alert variant="info">
          <Info />
          <AlertTitle>Catatan Pengguna iPhone / iPad</AlertTitle>
          <AlertDescription className="gap-2">
            <span>
              Pada iOS PWA, audio alarm sirine darurat hanya berbunyi otomatis saat aplikasi terbuka. Aktifkan notifikasi agar peringatan tetap masuk.
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDismissIosBanner}
            >
              Mengerti
            </Button>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
