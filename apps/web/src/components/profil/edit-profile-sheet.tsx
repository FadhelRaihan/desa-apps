"use client";

import { useState, type FormEvent } from "react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { useRouter } from "next/navigation";
import type {
  JenisKelamin,
  Role,
  StatusPerubahanData,
} from "@prisma/client";
import { CheckCircle2, Clock, Pencil, XCircle } from "lucide-react";
import { formatDateId, formatGender, toDateInputValue } from "@/lib/format-warga";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";

export interface ProfileDataDto {
  nama_lengkap: string;
  email: string | null;
  nik: string | null;
  jenis_kelamin: JenisKelamin | null;
  tanggal_lahir: string | null;
  no_hp: string | null;
  pendingEditStatus: StatusPerubahanData | null;
  pendingEditRejectedReason: string | null;
}

interface EditProfileSheetProps {
  profile: ProfileDataDto;
  actorRole?: Role;
}

export function EditProfileSheet({ profile, actorRole }: EditProfileSheetProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [namaLengkap, setNamaLengkap] = useState(profile.nama_lengkap);
  const [nik, setNik] = useState(profile.nik ?? "");
  const [jenisKelamin, setJenisKelamin] = useState<JenisKelamin>(
    profile.jenis_kelamin ?? "LAKI_LAKI"
  );
  const [tanggalLahir, setTanggalLahir] = useState(
    toDateInputValue(profile.tanggal_lahir)
  );
  const [noHp, setNoHp] = useState(profile.no_hp ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>();
  const submitLabel =
    actorRole === "RW"
      ? "Simpan Perubahan"
      : actorRole === "RT"
        ? "Ajukan ke RW"
        : "Ajukan ke RT";
  const pendingButtonLabel =
    actorRole === "RT" ? "Menunggu Persetujuan RW" : "Menunggu Persetujuan RT";

  const hasPending = profile.pendingEditStatus === "PENDING_RT";

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setIsEditing(false);
      setFeedback(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/perubahan-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jenis: "EDIT_PRIBADI",
          namaLengkap: namaLengkap.trim(),
          nik: nik.trim(),
          jenisKelamin,
          tanggalLahir,
          noHp: noHp.trim() || undefined,
        }),
      });
      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
        data?: { status?: StatusPerubahanData };
      };

      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal mengirim perubahan data pribadi.",
        });
        return;
      }

      setIsEditing(false);
      const isApproved = json.data?.status === "APPROVED";
      setFeedback({
        type: "success",
        message: isApproved
          ? "Data pribadi berhasil diperbarui."
          : actorRole === "RT"
            ? "Pengajuan ubah data pribadi dikirim untuk persetujuan Ketua RW."
            : "Pengajuan ubah data pribadi dikirim untuk persetujuan Ketua RT.",
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Gagal terhubung ke server. Coba lagi.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-w-0 w-full"
        >
          <Pencil data-icon="inline-start" />
          <span className="truncate">Data Pribadi</span>
        </Button>
      </SheetTrigger>

      <SheetContent
        side="bottom"
        className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader className="text-left">
          <div className="flex items-center gap-2">
            <SheetTitle>Data Pribadi</SheetTitle>
            {hasPending && (
              <Badge variant="warning">
                {actorRole === "RT" ? "Menunggu RW" : "Menunggu RT"}
              </Badge>
            )}
          </div>
          <SheetDescription className="text-xs">
            {isEditing
              ? actorRole === "RW"
                ? "Perubahan data pribadi Anda langsung tersimpan."
                : actorRole === "RT"
                  ? "Perubahan data pribadi akan aktif setelah disetujui Ketua RW."
                  : "Perubahan data pribadi akan aktif setelah disetujui Ketua RT."
              : "Ringkasan identitas penduduk milik akun Anda."}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-3 px-4 pb-4">
          {feedback && (
            <Alert variant={feedback.type}>
              {feedback.type === "success" ? <CheckCircle2 /> : <XCircle />}
              <AlertDescription className="text-xs">
                {feedback.message}
              </AlertDescription>
            </Alert>
          )}

          {hasPending && (
            <Alert variant="warning">
              <Clock />
              <AlertDescription className="text-xs">
                Pengajuan ubah data Anda sedang menunggu persetujuan{" "}
                {actorRole === "RT" ? "Ketua RW" : "Ketua RT"}.
              </AlertDescription>
            </Alert>
          )}

          {profile.pendingEditStatus === "REJECTED" &&
            profile.pendingEditRejectedReason && (
              <Alert variant="destructive">
                <XCircle />
                <AlertDescription className="text-xs">
                  <strong>Pengajuan terakhir ditolak:</strong>{" "}
                  {profile.pendingEditRejectedReason}
                </AlertDescription>
              </Alert>
            )}

          {!isEditing ? (
            <>
              <div className="flex flex-col gap-2 rounded-lg bg-muted p-3.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Nama Lengkap</span>
                  <span className="font-semibold text-right">
                    {profile.nama_lengkap}
                  </span>
                </div>
                <Separator />
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">NIK</span>
                  <span className="font-semibold">{profile.nik ?? "-"}</span>
                </div>
                <Separator />
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Jenis Kelamin</span>
                  <span className="font-semibold">
                    {formatGender(profile.jenis_kelamin)}
                  </span>
                </div>
                <Separator />
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Tanggal Lahir</span>
                  <span className="font-semibold">
                    {formatDateId(profile.tanggal_lahir)}
                  </span>
                </div>
                <Separator />
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Email</span>
                  <span className="truncate font-semibold">
                    {profile.email ?? "-"}
                  </span>
                </div>
                <Separator />
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">No. HP</span>
                  <span className="font-semibold">{profile.no_hp || "-"}</span>
                </div>
              </div>

              <SheetFooter className="p-0">
                <Button
                  type="button"
                  size="lg"
                  disabled={hasPending}
                  onClick={() => setIsEditing(true)}
                  className="w-full"
                >
                  <Pencil data-icon="inline-start" />
                  <span>
                    {hasPending ? pendingButtonLabel : "Ajukan Ubah Data"}
                  </span>
                </Button>
              </SheetFooter>
            </>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              <FieldGroup className="gap-3">
                <Field>
                  <FieldLabel htmlFor="edit-self-nama">Nama Lengkap</FieldLabel>
                  <Input
                    id="edit-self-nama"
                    required
                    value={namaLengkap}
                    onChange={(event) => setNamaLengkap(event.target.value)}
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="edit-self-nik">NIK (16 angka)</FieldLabel>
                  <Input
                    id="edit-self-nik"
                    inputMode="numeric"
                    maxLength={16}
                    required
                    value={nik}
                    onChange={(event) =>
                      setNik(event.target.value.replace(/\D/g, "").slice(0, 16))
                    }
                  />
                </Field>

                <div className="grid grid-cols-2 gap-3">
                  <Field>
                    <FieldLabel htmlFor="edit-self-jk">
                      Jenis Kelamin
                    </FieldLabel>
                    <Select
                      value={jenisKelamin}
                      onValueChange={(val) =>
                        setJenisKelamin(val as JenisKelamin)
                      }
                    >
                      <SelectTrigger id="edit-self-jk" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="LAKI_LAKI">Laki-laki</SelectItem>
                          <SelectItem value="PEREMPUAN">Perempuan</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="edit-self-tgl">
                      Tanggal Lahir
                    </FieldLabel>
                    <Input
                      id="edit-self-tgl"
                      type="date"
                      required
                      value={tanggalLahir}
                      onChange={(event) => setTanggalLahir(event.target.value)}
                    />
                  </Field>
                </div>

                <Field>
                  <FieldLabel htmlFor="edit-self-hp">
                    No. HP (Opsional)
                  </FieldLabel>
                  <Input
                    id="edit-self-hp"
                    type="tel"
                    value={noHp}
                    onChange={(event) => setNoHp(event.target.value)}
                    placeholder="0812xxxxxxxx"
                  />
                </Field>
              </FieldGroup>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => setIsEditing(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && <Spinner data-icon="inline-start" />}
                  <span>{isSubmitting ? "Menyimpan..." : submitLabel}</span>
                </Button>
              </div>
            </form>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
