"use client";

import { useState } from "react";
import { CheckCircle2, Home, Power, PowerOff } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import type { MyKkSireneDeviceDto } from "@/services/sirene.service";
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
import { Spinner } from "@/components/ui/spinner";

interface MyHomeSireneCardProps {
  devices: MyKkSireneDeviceDto[];
}

export function MyHomeSireneCard({ devices }: MyHomeSireneCardProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [onlineStateMap, setOnlineStateMap] = useState<Record<string, boolean>>(
    () =>
      Object.fromEntries(devices.map((device) => [device.id, device.is_online]))
  );
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>();

  if (devices.length === 0) {
    return null;
  }

  async function handleToggle(device: MyKkSireneDeviceDto, turnOn: boolean) {
    const key = `${device.id}:${turnOn ? "on" : "off"}`;
    setBusyKey(key);
    setFeedback(null);

    try {
      const response = await fetch("/api/sirene/my-device", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: device.id, turnOn }),
      });
      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
        code?: string;
      };

      if (!response.ok || !json.ok) {
        if (
          json.code === "TUYA_DEVICE_OFFLINE" ||
          json.code === "TUYA_DEVICE_NOT_FOUND"
        ) {
          setOnlineStateMap((prev) => ({ ...prev, [device.id]: false }));
        }
        setFeedback({
          type: "destructive",
          message:
            json.error ??
            "Gagal mengirim perintah ke sirine rumah Anda. Periksa koneksi Wi-Fi dan listrik perangkat.",
        });
        return;
      }

      setOnlineStateMap((prev) => ({ ...prev, [device.id]: true }));
      setFeedback({
        type: "success",
        message: `${device.device_name} berhasil ${turnOn ? "DINYALAKAN" : "DIMATIKAN"}.`,
      });
    } catch {
      setFeedback({
        type: "destructive",
        message:
          "Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <Card className="gap-3 py-3.5">
      <CardHeader className="gap-1 px-4">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-md bg-danger-subtle text-destructive">
            <Home className="size-4" />
          </div>
          <CardTitle className="text-sm">Sirine Rumah Saya</CardTitle>
        </div>
        <CardDescription className="text-xs">
          Menyalakan atau mematikan perangkat rumah Anda saja (tidak membunyikan
          alarm RT).
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-3 px-4">
        {feedback && (
          <Alert variant={feedback.type}>
            {feedback.type === "success" && <CheckCircle2 />}
            <AlertDescription className="text-xs">
              {feedback.message}
            </AlertDescription>
          </Alert>
        )}

        {devices.map((device) => {
          const isTurningOn = busyKey === `${device.id}:on`;
          const isTurningOff = busyKey === `${device.id}:off`;
          const isAnyBusy = isTurningOn || isTurningOff;
          const isOnline = onlineStateMap[device.id] ?? device.is_online;

          return (
            <div
              key={device.id}
              className="flex flex-col gap-2 rounded-lg border border-border/80 bg-muted/30 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold">
                  {device.device_name}
                </span>
                <Badge
                  variant={isOnline ? "success" : "danger"}
                  className="shrink-0"
                >
                  {isOnline ? "Online" : "Terputus"}
                </Badge>
              </div>

              {!isOnline && (
                <p className="text-[11px] text-destructive">
                  Sambungan perangkat terputus. Periksa aliran listrik &amp;
                  Wi-Fi rumah.
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={isAnyBusy}
                  onClick={() => handleToggle(device, true)}
                  className="min-h-11 text-xs font-semibold"
                >
                  {isTurningOn ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <Power className="size-4" />
                  )}
                  <span>Nyalakan</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isAnyBusy}
                  onClick={() => handleToggle(device, false)}
                  className="min-h-11 bg-background text-xs font-semibold"
                >
                  {isTurningOff ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <PowerOff className="size-4" />
                  )}
                  <span>Matikan</span>
                </Button>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
