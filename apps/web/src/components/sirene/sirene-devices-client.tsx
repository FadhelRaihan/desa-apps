"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  Info,
  Radio,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { formatDateTimeId } from "@/lib/format-surat";
import type { TuyaDeviceSummary } from "@/lib/tuya";
import type { SireneDeviceDto } from "@/services/sirene.service";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";

interface SireneDevicesClientProps {
  initialDevices: SireneDeviceDto[];
  tuyaConfigured: boolean;
  pendingToken: string | null;
  pendingDevices: TuyaDeviceSummary[];
  initialError: string | null;
}

export function SireneDevicesClient({
  initialDevices,
  tuyaConfigured,
  pendingToken,
  pendingDevices,
  initialError,
}: SireneDevicesClientProps) {
  const router = useRouter();
  const [devices, setDevices] = useState<SireneDeviceDto[]>(initialDevices);
  const [selectedTuyaId, setSelectedTuyaId] = useState<string>(
    pendingDevices[0]?.id ?? ""
  );
  const [deviceName, setDeviceName] = useState<string>(
    pendingDevices[0]?.name ?? "Sirine Smart Breaker"
  );
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>(initialError ? { type: "destructive", message: initialError } : null);

  async function refreshDevices() {
    const response = await fetch("/api/devices/sirene");
    const json = (await response.json()) as {
      ok: boolean;
      data?: { devices: SireneDeviceDto[] };
    };
    if (response.ok && json.ok && json.data) {
      setDevices(json.data.devices);
    }
    router.refresh();
  }

  async function handleSavePendingDevice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendingToken || !selectedTuyaId) {
      return;
    }

    setIsSaving(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/devices/sirene", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pendingToken,
          deviceId: selectedTuyaId,
          deviceName: deviceName.trim(),
        }),
      });
      const json = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal mendaftarkan perangkat sirine.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: "Perangkat Smart Breaker berhasil dihubungkan ke wilayah RT.",
      });
      router.replace("/profil/sirine");
      await refreshDevices();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(deviceId: string) {
    if (confirmDeleteId !== deviceId) {
      setConfirmDeleteId(deviceId);
      return;
    }

    setDeletingId(deviceId);
    setFeedback(null);
    try {
      const response = await fetch(`/api/devices/sirene/${deviceId}`, {
        method: "DELETE",
      });
      const json = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal menghapus perangkat sirine.",
        });
        return;
      }

      setConfirmDeleteId(null);
      setFeedback({
        type: "success",
        message: "Perangkat sirine berhasil dihapus.",
      });
      await refreshDevices();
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
      {feedback && (
        <Alert variant={feedback.type}>
          {feedback.type === "success" && <CheckCircle2 />}
          <AlertDescription className="text-xs">
            {feedback.message}
          </AlertDescription>
        </Alert>
      )}

      {!tuyaConfigured && (
        <Alert variant="info">
          <Info />
          <AlertTitle className="text-xs font-semibold">
            Mode Simulasi Aplikasi (Belum Ada Perangkat IoT)
          </AlertTitle>
          <AlertDescription className="text-xs">
            Kredensial Tuya Smart Life belum diaktifkan pada server. Tombol sirine
            darurat tetap berfungsi penuh untuk alarm suara aplikasi, layar darurat
            se-RT, dan notifikasi Web Push.
          </AlertDescription>
        </Alert>
      )}

      {pendingToken && pendingDevices.length > 0 && (
        <Card className="border-primary/40 py-4">
          <CardHeader className="px-4">
            <CardTitle className="text-sm">
              Pilih Perangkat Smart Breaker
            </CardTitle>
            <CardDescription className="text-xs">
              Pilih perangkat dari akun Tuya Smart Life Anda untuk dijadikan sirine RT.
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleSavePendingDevice}>
            <CardContent className="px-4 pb-4">
              <FieldGroup className="gap-3">
                <Field>
                  <FieldLabel htmlFor="select-tuya-device">
                    Perangkat Ditemukan
                  </FieldLabel>
                  <Select
                    value={selectedTuyaId}
                    onValueChange={(value) => {
                      setSelectedTuyaId(value);
                      const picked = pendingDevices.find((d) => d.id === value);
                      if (picked) {
                        setDeviceName(picked.name);
                      }
                    }}
                  >
                    <SelectTrigger id="select-tuya-device" className="min-h-11 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectGroup>
                        {pendingDevices.map((dev) => (
                          <SelectItem key={dev.id} value={dev.id}>
                            {dev.name} ({dev.online ? "Online" : "Offline"})
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel htmlFor="device-alias">
                    Label Lokasi Sirine
                  </FieldLabel>
                  <Input
                    id="device-alias"
                    value={deviceName}
                    onChange={(e) => setDeviceName(e.target.value)}
                    minLength={2}
                    maxLength={100}
                    required
                    placeholder="Contoh: Sirine Pos Kamling RT 01"
                  />
                </Field>
              </FieldGroup>
            </CardContent>
            <CardFooter className="px-4">
              <Button
                type="submit"
                disabled={isSaving}
                className="min-h-11 w-full"
              >
                {isSaving ? (
                  <>
                    <Spinner data-icon="inline-start" />
                    <span>Menyimpan Perangkat...</span>
                  </>
                ) : (
                  <span>Simpan &amp; Hubungkan Perangkat</span>
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>
      )}

      {pendingToken && pendingDevices.length === 0 && (
        <Alert variant="warning">
          <AlertDescription className="text-xs">
            Sesi pemilihan perangkat tidak menemukan Smart Breaker atau sudah kedaluwarsa. Pastikan perangkat sudah ditambahkan ke aplikasi Smart Life terlebih dahulu.
          </AlertDescription>
        </Alert>
      )}

      <Card className="py-4">
        <CardHeader className="gap-1 px-4">
          <CardTitle className="text-sm">Hubungkan Tuya Smart Life</CardTitle>
          <CardDescription className="text-xs">
            Warga yang memasang Smart Breaker sirine dapat menghubungkan akun Smart Life tanpa perlu mengirim token manual.
          </CardDescription>
        </CardHeader>
        <CardFooter className="px-4 pt-3">
          {tuyaConfigured ? (
            <Button asChild size="lg" className="min-h-11 w-full">
              <a href="/api/devices/tuya/authorize">
                <ExternalLink data-icon="inline-start" />
                <span>Hubungkan Tuya Smart Life</span>
              </a>
            </Button>
          ) : (
            <Button type="button" size="lg" disabled className="min-h-11 w-full">
              <ExternalLink data-icon="inline-start" />
              <span>Hubungkan Tuya Smart Life (Menunggu Konfigurasi)</span>
            </Button>
          )}
        </CardFooter>
      </Card>

      <div className="flex flex-col gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Perangkat Terdaftar ({devices.length})
        </h2>

        {devices.length === 0 ? (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Radio />
              </EmptyMedia>
              <EmptyTitle className="text-sm">
                Belum ada perangkat Smart Breaker
              </EmptyTitle>
              <EmptyDescription className="text-xs">
                Saat sirine dinyalakan, alarm tetap berbunyi lewat aplikasi HP seluruh warga RT.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-2.5">
            {devices.map((device) => (
              <Card key={device.id} className="py-3">
                <CardContent className="flex items-start justify-between gap-3 px-4">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold">
                        {device.device_name}
                      </span>
                      <Badge variant={device.is_online ? "success" : "outline"}>
                        {device.is_online ? (
                          <Wifi className="size-3" />
                        ) : (
                          <WifiOff className="size-3" />
                        )}
                        {device.is_online ? "Online" : "Siaga"}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      RT {String(device.rt_nomor).padStart(2, "0")} ·{" "}
                      {device.owner_name}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      ID: {device.tuya_device_id}
                      {device.last_seen_at
                        ? ` · Aktif ${formatDateTimeId(device.last_seen_at)}`
                        : ""}
                    </span>
                  </div>

                  <Button
                    type="button"
                    variant={
                      confirmDeleteId === device.id ? "destructive" : "ghost"
                    }
                    size="sm"
                    disabled={deletingId === device.id}
                    onClick={() => handleDelete(device.id)}
                    className="shrink-0"
                  >
                    {deletingId === device.id ? (
                      <Spinner />
                    ) : (
                      <Trash2 className="size-4" />
                    )}
                    {confirmDeleteId === device.id && (
                      <span className="text-xs">Yakin?</span>
                    )}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Card className="bg-muted/40 py-3.5">
        <CardHeader className="gap-1 px-4">
          <CardTitle className="text-xs font-bold">
            Panduan Migrasi Pengguna BIOTA Smart Home
          </CardTitle>
          <CardDescription className="text-xs">
            Perangkat Smart Breaker merek BIOTA berbasis platform Tuya. Jika saat ini masih terpasang di aplikasi BIOTA:
          </CardDescription>
        </CardHeader>
        <CardContent className="px-4 pt-2">
          <ol className="flex list-decimal flex-col gap-1.5 pl-4 text-xs text-muted-foreground">
            <li>Unduh aplikasi resmi <strong>Tuya Smart</strong> atau <strong>Smart Life</strong> di Play Store / App Store.</li>
            <li>Reset perangkat Smart Breaker dengan menahan tombol power fisik selama ±5 detik hingga lampu berkedip cepat.</li>
            <li>Tambahkan ulang perangkat di aplikasi <strong>Smart Life</strong> (hanya perlu dilakukan sekali).</li>
            <li>Kembali ke halaman ini lalu ketuk <strong>Hubungkan Tuya Smart Life</strong> untuk memilih perangkat Anda.</li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
