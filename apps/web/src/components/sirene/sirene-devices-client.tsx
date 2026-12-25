"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Info,
  Power,
  PowerOff,
  Radio,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { formatDateTimeId } from "@/lib/format-surat";
import type { TuyaDeviceSummary } from "@/lib/tuya";
import type {
  CloudDevicesDiscoveryDto,
  RtMappingOptionDto,
  SireneDeviceDto,
} from "@/services/sirene.service";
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
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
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
  rtOptions: RtMappingOptionDto[];
  defaultRtId: string;
  tuyaConfigured: boolean;
  pendingToken: string | null;
  pendingDevices: TuyaDeviceSummary[];
  initialError: string | null;
}

export function SireneDevicesClient({
  initialDevices,
  rtOptions,
  defaultRtId,
  tuyaConfigured,
  pendingToken,
  pendingDevices,
  initialError,
}: SireneDevicesClientProps) {
  const router = useRouter();
  const [devices, setDevices] = useState<SireneDeviceDto[]>(initialDevices);

  const resolvedInitialRt =
    rtOptions.find((rt) => rt.id === defaultRtId) ?? rtOptions[0] ?? null;

  // Cloud Project discovery state
  const [discovery, setDiscovery] = useState<CloudDevicesDiscoveryDto | null>(
    null
  );
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);
  const [selectedTuyaId, setSelectedTuyaId] = useState<string>(
    pendingDevices[0]?.id ?? ""
  );
  const [selectedRtId, setSelectedRtId] = useState<string>(
    resolvedInitialRt?.id ?? ""
  );
  const [selectedKkId, setSelectedKkId] = useState<string>(
    resolvedInitialRt?.kkList[0]?.id ?? ""
  );
  const [deviceName, setDeviceName] = useState<string>(
    pendingDevices[0]?.name ?? "Sirine Smart Breaker"
  );

  const [isSaving, setIsSaving] = useState(false);
  const [isSyncingStatus, setIsSyncingStatus] = useState(false);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>(initialError ? { type: "destructive", message: initialError } : null);

  const currentRt = rtOptions.find((rt) => rt.id === selectedRtId) ?? null;
  const currentKkList = currentRt?.kkList ?? [];

  function handleRtChange(nextRtId: string) {
    setSelectedRtId(nextRtId);
    const nextRt = rtOptions.find((rt) => rt.id === nextRtId);
    setSelectedKkId(nextRt?.kkList[0]?.id ?? "");
  }

  async function handleSyncStatus() {
    setIsSyncingStatus(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/devices/sirene/sync-status", {
        method: "POST",
      });
      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
        data?: {
          checked: number;
          online: number;
          offline: number;
          devices: SireneDeviceDto[];
        };
      };
      if (!response.ok || !json.ok || !json.data) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal memeriksa status perangkat.",
        });
        return;
      }
      setDevices(json.data.devices);
      setFeedback({
        type: json.data.offline > 0 ? "destructive" : "success",
        message: `Status diperbarui: ${json.data.online} Online, ${json.data.offline} Terputus.`,
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setIsSyncingStatus(false);
    }
  }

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

  async function handleLoadCloudDevices() {
    setIsLoadingCloud(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/devices/tuya/cloud-devices");
      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
        data?: CloudDevicesDiscoveryDto;
      };

      if (!response.ok || !json.ok || !json.data) {
        setFeedback({
          type: "destructive",
          message:
            json.error ?? "Gagal memuat daftar perangkat dari Tuya Cloud.",
        });
        return;
      }

      setDiscovery(json.data);
      if (json.data.devices.length > 0) {
        setSelectedTuyaId(json.data.devices[0].id);
        setDeviceName(json.data.devices[0].name);
      }
    } catch {
      setFeedback({
        type: "destructive",
        message: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setIsLoadingCloud(false);
    }
  }

  async function handleSaveDevice(
    event: FormEvent<HTMLFormElement>,
    source: "cloud" | "oauth"
  ) {
    event.preventDefault();
    if (!selectedTuyaId || !selectedRtId || !selectedKkId) {
      setFeedback({
        type: "destructive",
        message: "Pilih perangkat, wilayah RT, dan keluarga (KK) lokasi pemasangan.",
      });
      return;
    }

    setIsSaving(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/devices/sirene", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source,
          ...(source === "oauth" && pendingToken ? { pendingToken } : {}),
          rtId: selectedRtId,
          kkId: selectedKkId,
          deviceId: selectedTuyaId,
          deviceName: deviceName.trim(),
        }),
      });
      const json = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal memetakan perangkat sirine.",
        });
        return;
      }

      setDiscovery(null);
      setFeedback({
        type: "success",
        message: "Smart Breaker berhasil dipetakan ke RT & keluarga tujuan.",
      });
      if (pendingToken) {
        router.replace("/profil/sirine");
      }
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

  async function handleTestSwitch(device: SireneDeviceDto, turnOn: boolean) {
    const key = `${device.id}:${turnOn ? "on" : "off"}`;
    setTestingKey(key);
    setFeedback(null);
    try {
      const response = await fetch(`/api/devices/sirene/${device.id}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ turnOn }),
      });
      const json = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal mengirim perintah tes ke perangkat.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: `${device.device_name} berhasil diperintahkan ${turnOn ? "MENYALA (ON)" : "MATI (OFF)"}.`,
      });
      await refreshDevices();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setTestingKey(null);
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
        message: "Pemetaan perangkat sirine berhasil dihapus.",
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

  const selectableDevices =
    pendingToken && pendingDevices.length > 0
      ? pendingDevices
      : discovery?.devices ?? null;
  const activeSource: "cloud" | "oauth" =
    pendingToken && pendingDevices.length > 0 ? "oauth" : "cloud";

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
            Kredensial Tuya Belum Diatur di Server
          </AlertTitle>
          <AlertDescription className="text-xs">
            Isi <code>TUYA_BASE_URL</code>, <code>TUYA_CLIENT_ID</code>, dan{" "}
            <code>TUYA_CLIENT_SECRET</code> pada file <code>.env</code> untuk
            mengambil &amp; mengontrol Smart Breaker fisik.
          </AlertDescription>
        </Alert>
      )}

      <Card className="py-4">
        <CardHeader className="gap-1 px-4">
          <CardTitle className="text-sm">
            Ambil Smart Breaker dari Tuya Cloud
          </CardTitle>
          <CardDescription className="text-xs">
            Pengurus (Ketua RW, Pengurus RW, atau Ketua RT) dapat memuat perangkat
            dari akun Smart Life RW yang sudah di-link di Tuya Platform, lalu
            memetakannya ke warga / lokasi pemasangan.
          </CardDescription>
        </CardHeader>
        <CardFooter className="px-4 pt-3">
          <Button
            type="button"
            size="lg"
            disabled={!tuyaConfigured || isLoadingCloud}
            onClick={handleLoadCloudDevices}
            className="min-h-11 w-full"
          >
            {isLoadingCloud ? (
              <>
                <Spinner data-icon="inline-start" />
                <span>Mengambil Daftar Perangkat...</span>
              </>
            ) : (
              <>
                <RefreshCw data-icon="inline-start" />
                <span>Muat Perangkat dari Tuya Cloud</span>
              </>
            )}
          </Button>
        </CardFooter>
      </Card>

      {selectableDevices && selectableDevices.length > 0 && (
        <Card className="border-primary/40 py-4">
          <CardHeader className="px-4">
            <CardTitle className="text-sm">
              Petakan Perangkat ke RT &amp; Keluarga
            </CardTitle>
            <CardDescription className="text-xs">
              Tersedia {selectableDevices.length} perangkat baru yang siap dipetakan.
            </CardDescription>
          </CardHeader>
          <form onSubmit={(e) => handleSaveDevice(e, activeSource)}>
            <CardContent className="px-4 pb-4">
              <FieldGroup className="gap-3">
                <Field>
                  <FieldLabel htmlFor="select-tuya-device">
                    Perangkat Smart Breaker
                  </FieldLabel>
                  <Select
                    value={selectedTuyaId}
                    onValueChange={(value) => {
                      setSelectedTuyaId(value);
                      const picked = selectableDevices.find(
                        (d) => d.id === value
                      );
                      if (picked) {
                        setDeviceName(picked.name);
                      }
                    }}
                  >
                    <SelectTrigger
                      id="select-tuya-device"
                      className="min-h-11 w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectGroup>
                        {selectableDevices.map((dev) => (
                          <SelectItem key={dev.id} value={dev.id}>
                            {dev.name} ({dev.online ? "Online" : "Offline"})
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel htmlFor="select-rt-target">
                    Wilayah RT Lokasi Pemasangan
                  </FieldLabel>
                  <Select value={selectedRtId} onValueChange={handleRtChange}>
                    <SelectTrigger
                      id="select-rt-target"
                      className="min-h-11 w-full"
                    >
                      <SelectValue placeholder="Pilih RT" />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectGroup>
                        {rtOptions.map((rt) => (
                          <SelectItem key={rt.id} value={rt.id}>
                            RT {String(rt.nomor_rt).padStart(2, "0")} (
                            {rt.kkList.length} KK aktif)
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel htmlFor="select-kk-target">
                    Keluarga / KK Pemilik Lokasi
                  </FieldLabel>
                  <Select
                    value={selectedKkId || undefined}
                    onValueChange={setSelectedKkId}
                    disabled={currentKkList.length === 0}
                  >
                    <SelectTrigger
                      id="select-kk-target"
                      className="min-h-11 w-full"
                    >
                      <SelectValue
                        placeholder={
                          currentKkList.length === 0
                            ? "Belum ada KK aktif di RT ini"
                            : "Pilih Keluarga / KK"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectGroup>
                        {currentKkList.map((kk) => (
                          <SelectItem key={kk.id} value={kk.id}>
                            {kk.kepala_keluarga_name} — {kk.alamat_lengkap}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  {currentKkList.length === 0 && (
                    <FieldDescription className="text-destructive">
                      RT ini belum memiliki KK berstatus aktif.
                    </FieldDescription>
                  )}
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
                    placeholder="Contoh: Sirine Rumah Pak Budi / Pos RT 01"
                  />
                </Field>
              </FieldGroup>
            </CardContent>
            <CardFooter className="px-4">
              <Button
                type="submit"
                disabled={
                  isSaving ||
                  !selectedTuyaId ||
                  !selectedRtId ||
                  !selectedKkId
                }
                className="min-h-11 w-full"
              >
                {isSaving ? (
                  <>
                    <Spinner data-icon="inline-start" />
                    <span>Menyimpan Pemetaan...</span>
                  </>
                ) : (
                  <span>Simpan Pemetaan Perangkat</span>
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>
      )}

      {discovery !== null && discovery.devices.length === 0 && (
        <Alert variant={discovery.alreadyMappedCount > 0 ? "info" : "warning"}>
          <AlertDescription className="text-xs">
            {discovery.alreadyMappedCount > 0 ? (
              <>
                Semua perangkat di proyek Tuya Cloud (
                <strong>{discovery.alreadyMappedCount} perangkat</strong>) sudah
                dipetakan di Desa Apps.
              </>
            ) : (
              <>
                Belum ada perangkat di proyek Tuya Anda. Pastikan akun Smart Life
                RW sudah di-scan QR di{" "}
                <strong>Devices → Link App Account → Tuya App Account Authorization</strong>{" "}
                dan Data Center proyek sama (<strong>Singapore</strong>).
              </>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Perangkat Terdaftar ({devices.length})
          </h2>
          {devices.length > 0 && tuyaConfigured && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isSyncingStatus}
              onClick={handleSyncStatus}
              className="h-7 gap-1 px-2 text-xs text-primary"
            >
              {isSyncingStatus ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <RefreshCw className="size-3" />
              )}
              <span>Cek Status</span>
            </Button>
          )}
        </div>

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
                Saat sirine dinyalakan, alarm tetap berbunyi lewat aplikasi HP
                seluruh warga RT.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-2.5">
            {devices.map((device) => {
              const isTestingOn = testingKey === `${device.id}:on`;
              const isTestingOff = testingKey === `${device.id}:off`;
              const isAnyTesting = isTestingOn || isTestingOff;

              return (
                <Card key={device.id} className="gap-2.5 py-3">
                  <CardContent className="flex items-start justify-between gap-3 px-4">
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold">
                          {device.device_name}
                        </span>
                        <Badge
                          variant={device.is_online ? "success" : "danger"}
                        >
                          {device.is_online ? (
                            <Wifi className="size-3" />
                          ) : (
                            <WifiOff className="size-3" />
                          )}
                          {device.is_online ? "Online" : "Terputus"}
                        </Badge>
                      </div>
                      <span className="text-xs font-medium text-foreground/90">
                        RT {String(device.rt_nomor).padStart(2, "0")} · Kel.{" "}
                        {device.kk_kepala_name}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {device.kk_alamat}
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
                      disabled={deletingId === device.id || isAnyTesting}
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

                  <CardFooter className="grid grid-cols-2 gap-2 border-t px-4 pt-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!tuyaConfigured || isAnyTesting}
                      onClick={() => handleTestSwitch(device, true)}
                      className="min-h-9 text-xs"
                    >
                      {isTestingOn ? (
                        <Spinner data-icon="inline-start" />
                      ) : (
                        <Power className="size-3.5 text-destructive" />
                      )}
                      <span>Tes Nyalakan</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!tuyaConfigured || isAnyTesting}
                      onClick={() => handleTestSwitch(device, false)}
                      className="min-h-9 text-xs"
                    >
                      {isTestingOff ? (
                        <Spinner data-icon="inline-start" />
                      ) : (
                        <PowerOff className="size-3.5 text-muted-foreground" />
                      )}
                      <span>Tes Matikan</span>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <Card className="bg-muted/40 py-3.5">
        <CardHeader className="gap-1 px-4">
          <CardTitle className="text-xs font-bold">
            Panduan Pemasangan (Smart Life RW &amp; BIOTA)
          </CardTitle>
          <CardDescription className="text-xs">
            Warga tidak perlu menginstal Smart Life. Cukup pengurus yang
            melakukan pairing saat pemasangan alat:
          </CardDescription>
        </CardHeader>
        <CardContent className="px-4 pt-2">
          <ol className="flex list-decimal flex-col gap-1.5 pl-4 text-xs text-muted-foreground">
            <li>
              Buka aplikasi <strong>Smart Life</strong> akun khusus RW di HP
              pengurus (atau reset alat BIOTA selama ±5 detik lalu tambahkan ke
              Smart Life RW).
            </li>
            <li>
              Sambungkan Smart Breaker ke Wi-Fi lokasi warga melalui aplikasi
              Smart Life tersebut.
            </li>
            <li>
              Kembali ke halaman ini, tekan{" "}
              <strong>Muat Perangkat dari Tuya Cloud</strong>, lalu pilih RT
              dan Keluarga (KK) lokasi alat terpasang.
            </li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
