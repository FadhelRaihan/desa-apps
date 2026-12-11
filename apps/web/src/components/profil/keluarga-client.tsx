"use client";

import { useState, type FormEvent } from "react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { useRouter } from "next/navigation";
import type {
  HubunganKK,
  JenisKelamin,
  JenisPerubahanData,
  Role,
  StatusAnggota,
  StatusPerubahanData,
} from "@prisma/client";
import {
  CheckCircle2,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import {
  formatDateId,
  formatGender,
  formatHubungan,
  toDateInputValue,
} from "@/lib/format-warga";
import {
  createEmptyMemberForm,
  MemberFields,
  type MemberFormValue,
} from "@/components/keluarga/member-fields";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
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
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

export interface FamilyMemberDto {
  id: string;
  nama_lengkap: string;
  nik: string | null;
  jenis_kelamin: JenisKelamin | null;
  tanggal_lahir: string | null;
  email: string | null;
  hasAccount: boolean;
  role: Role;
  hubungan_kk: HubunganKK;
  no_hp: string | null;
  status_anggota: StatusAnggota;
  member_rejected_reason: string | null;
}

export interface FamilyDataDto {
  isKepalaKeluarga: boolean;
  kk: {
    id: string;
    no_kk: string;
    alamat_lengkap: string;
    rt: { id: string; nomor_rt: number };
  };
  members: FamilyMemberDto[];
  archivedMembers: FamilyMemberDto[];
}

export interface FamilyChangeRequestDto {
  id: string;
  jenis: JenisPerubahanData;
  status: StatusPerubahanData;
  payload: Record<string, unknown>;
  rejected_reason: string | null;
  created_at: string;
  target_user: { id: string; nama_lengkap: string } | null;
}

interface KeluargaClientProps {
  currentUserId: string;
  actorRole?: Role;
  initialFamily: FamilyDataDto;
  initialChangeRequests: FamilyChangeRequestDto[];
}

const MEMBER_STATUS_BADGE: Record<
  StatusAnggota,
  { label: string; variant: "warning" | "success" | "danger" | "outline" }
> = {
  PENDING_RT: { label: "Menunggu RT", variant: "warning" },
  APPROVED: { label: "Aktif", variant: "success" },
  REJECTED: { label: "Ditolak", variant: "danger" },
  MENINGGAL: { label: "Meninggal", variant: "outline" },
  PINDAH: { label: "Pindah", variant: "outline" },
};

const JENIS_PERUBAHAN_LABEL: Record<JenisPerubahanData, string> = {
  EDIT_PRIBADI: "Edit Data Pribadi",
  EDIT_KK: "Edit Data KK",
  EDIT_ANGGOTA: "Edit Data Anggota",
  HAPUS_ANGGOTA: "Hapus Anggota",
};

type MemberSheetMode = "view" | "edit" | "account" | "delete";

export function KeluargaClient({
  currentUserId,
  actorRole,
  initialFamily,
  initialChangeRequests,
}: KeluargaClientProps) {
  const approverLabel = actorRole === "RT" ? "Ketua RW" : "Ketua RT";
  const shortApproverLabel = actorRole === "RT" ? "RW" : "RT";
  const submitChangeLabel =
    actorRole === "RW" ? "Simpan Perubahan" : `Ajukan ke ${shortApproverLabel}`;
  const submitDeleteLabel =
    actorRole === "RW" ? "Hapus & Arsipkan" : `Ajukan ke ${shortApproverLabel}`;
  const router = useRouter();
  const [family, setFamily] = useState<FamilyDataDto>(initialFamily);
  const [changeRequests, setChangeRequests] = useState<
    FamilyChangeRequestDto[]
  >(initialChangeRequests);

  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [newMember, setNewMember] = useState<MemberFormValue>(() => ({
    ...createEmptyMemberForm(false),
    createAccount: false,
  }));

  const [editKkSheetOpen, setEditKkSheetOpen] = useState(false);
  const [draftNoKk, setDraftNoKk] = useState(initialFamily.kk.no_kk);
  const [draftAlamat, setDraftAlamat] = useState(
    initialFamily.kk.alamat_lengkap
  );

  const [activeMember, setActiveMember] = useState<FamilyMemberDto | null>(
    null
  );
  const [memberMode, setMemberMode] = useState<MemberSheetMode>("view");

  // Draft for edit member
  const [editNama, setEditNama] = useState("");
  const [editNik, setEditNik] = useState("");
  const [editJk, setEditJk] = useState<JenisKelamin>("LAKI_LAKI");
  const [editTgl, setEditTgl] = useState("");
  const [editHubungan, setEditHubungan] = useState<HubunganKK>("ANGGOTA");
  const [editHp, setEditHp] = useState("");

  // Draft for create account
  const [accountEmail, setAccountEmail] = useState("");
  const [accountPassword, setAccountPassword] = useState("");

  // Draft for delete/archive member
  const [alasanHapus, setAlasanHapus] = useState<"MENINGGAL" | "PINDAH">(
    "MENINGGAL"
  );
  const [keteranganHapus, setKeteranganHapus] = useState("");

  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>();

  const visibleChangeRequests = changeRequests.filter(
    (req) => req.status === "PENDING_RT" || req.status === "REJECTED"
  );

  async function refreshAll() {
    const [famRes, reqRes] = await Promise.all([
      fetch("/api/keluarga"),
      fetch("/api/perubahan-data"),
    ]);
    const famJson = (await famRes.json()) as {
      ok: boolean;
      data?: FamilyDataDto;
    };
    const reqJson = (await reqRes.json()) as {
      ok: boolean;
      data?: { items: FamilyChangeRequestDto[] };
    };
    if (famRes.ok && famJson.ok && famJson.data) {
      setFamily(famJson.data);
    }
    if (reqRes.ok && reqJson.ok && reqJson.data?.items) {
      setChangeRequests(reqJson.data.items);
    }
    router.refresh();
  }

  function openMemberSheet(member: FamilyMemberDto) {
    setActiveMember(member);
    setMemberMode("view");
    setEditNama(member.nama_lengkap);
    setEditNik(member.nik ?? "");
    setEditJk(member.jenis_kelamin ?? "LAKI_LAKI");
    setEditTgl(toDateInputValue(member.tanggal_lahir));
    setEditHubungan(member.hubungan_kk);
    setEditHp(member.no_hp ?? "");
    setAccountEmail("");
    setAccountPassword("");
    setAlasanHapus("MENINGGAL");
    setKeteranganHapus("");
  }

  async function handleAddMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setIsBusy(true);

    try {
      const response = await fetch("/api/keluarga", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          namaLengkap: newMember.namaLengkap.trim(),
          nik: newMember.nik.trim(),
          jenisKelamin: newMember.jenisKelamin,
          tanggalLahir: newMember.tanggalLahir,
          hubunganKk: newMember.hubunganKk,
          noHp: newMember.noHp.trim() || undefined,
          createAccount: newMember.createAccount,
          ...(newMember.createAccount
            ? {
              email: newMember.email.trim(),
              password: newMember.password,
            }
            : {}),
        }),
      });
      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
        data?: { status_anggota?: StatusAnggota };
      };
      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal menambahkan anggota keluarga.",
        });
        return;
      }

      setAddSheetOpen(false);
      setNewMember({ ...createEmptyMemberForm(false), createAccount: false });
      setFeedback({
        type: "success",
        message:
          json.data?.status_anggota === "APPROVED"
            ? "Anggota keluarga berhasil ditambahkan."
            : `Anggota keluarga baru dikirim untuk persetujuan ${approverLabel}.`,
      });
      await refreshAll();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Gagal terhubung ke server. Coba lagi.",
      });
    } finally {
      setIsBusy(false);
    }
  }

  async function handleEditKkSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setIsBusy(true);
    try {
      const response = await fetch("/api/perubahan-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jenis: "EDIT_KK",
          noKk: draftNoKk.trim(),
          alamatLengkap: draftAlamat.trim(),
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
          message: json.error ?? "Gagal mengirim perubahan data KK.",
        });
        return;
      }

      setEditKkSheetOpen(false);
      setFeedback({
        type: "success",
        message:
          json.data?.status === "APPROVED"
            ? "Data KK berhasil diperbarui."
            : `Pengajuan ubah data KK dikirim untuk persetujuan ${approverLabel}.`,
      });
      await refreshAll();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Gagal terhubung ke server. Coba lagi.",
      });
    } finally {
      setIsBusy(false);
    }
  }

  async function handleEditMemberSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeMember) {
      return;
    }
    setFeedback(null);
    setIsBusy(true);
    try {
      const response = await fetch("/api/perubahan-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jenis: "EDIT_ANGGOTA",
          targetUserId: activeMember.id,
          namaLengkap: editNama.trim(),
          nik: editNik.trim(),
          jenisKelamin: editJk,
          tanggalLahir: editTgl,
          hubunganKk: editHubungan,
          noHp: editHp.trim() || undefined,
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
          message: json.error ?? "Gagal mengirim perubahan data anggota.",
        });
        return;
      }

      setActiveMember(null);
      setFeedback({
        type: "success",
        message:
          json.data?.status === "APPROVED"
            ? "Data anggota berhasil diperbarui."
            : `Pengajuan ubah data anggota dikirim ke ${approverLabel}.`,
      });
      await refreshAll();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Gagal terhubung ke server. Coba lagi.",
      });
    } finally {
      setIsBusy(false);
    }
  }

  async function handleActivateAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeMember) {
      return;
    }
    setFeedback(null);
    setIsBusy(true);
    try {
      const response = await fetch(`/api/keluarga/${activeMember.id}/account`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: accountEmail.trim(),
          password: accountPassword,
        }),
      });
      const json = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal membuat akun login anggota.",
        });
        return;
      }

      setActiveMember(null);
      setFeedback({
        type: "success",
        message: "Akun login anggota keluarga berhasil dibuat dan aktif.",
      });
      await refreshAll();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Gagal terhubung ke server. Coba lagi.",
      });
    } finally {
      setIsBusy(false);
    }
  }

  async function handleDeleteMemberSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeMember) {
      return;
    }
    setFeedback(null);
    setIsBusy(true);
    try {
      const response = await fetch("/api/perubahan-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jenis: "HAPUS_ANGGOTA",
          targetUserId: activeMember.id,
          alasanHapus,
          keterangan: keteranganHapus.trim() || undefined,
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
          message: json.error ?? "Gagal mengajukan penghapusan anggota.",
        });
        return;
      }

      setActiveMember(null);
      setFeedback({
        type: "success",
        message:
          json.data?.status === "APPROVED"
            ? "Anggota keluarga berhasil diarsipkan."
            : `Pengajuan hapus anggota dikirim untuk persetujuan ${approverLabel}.`,
      });
      await refreshAll();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Gagal terhubung ke server. Coba lagi.",
      });
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="gap-3 py-4">
        <CardHeader className="px-4">
          <CardTitle className="text-sm">KK {family.kk.no_kk}</CardTitle>
          <CardDescription className="text-xs">
            RT {String(family.kk.rt.nomor_rt).padStart(2, "0")} ·{" "}
            {family.kk.alamat_lengkap}
          </CardDescription>
        </CardHeader>
        {family.isKepalaKeluarga && (
          <CardFooter className="grid grid-cols-2 gap-2 px-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setDraftNoKk(family.kk.no_kk);
                setDraftAlamat(family.kk.alamat_lengkap);
                setEditKkSheetOpen(true);
              }}
            >
              <Pencil data-icon="inline-start" />
              <span>Edit KK</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setAddSheetOpen(true)}
            >
              <Plus data-icon="inline-start" />
              <span>Tambah</span>
            </Button>
          </CardFooter>
        )}
      </Card>

      {feedback && (
        <Alert variant={feedback.type}>
          {feedback.type === "success" ? <CheckCircle2 /> : <XCircle />}
          <AlertDescription className="text-xs">
            {feedback.message}
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Anggota Aktif ({family.members.length})
        </h2>

        {family.members.length === 0 ? (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Users />
              </EmptyMedia>
              <EmptyTitle className="text-sm">
                Belum ada anggota keluarga tercatat
              </EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-2.5">
            {family.members.map((member) => {
              const statusBadge = MEMBER_STATUS_BADGE[member.status_anggota];
              return (
                <Card
                  key={member.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openMemberSheet(member)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      openMemberSheet(member);
                    }
                  }}
                  className="cursor-pointer py-3 transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.99]"
                >
                  <CardHeader className="flex-row items-center justify-between gap-2 px-4">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <CardTitle className="truncate text-sm">
                        {member.nama_lengkap}
                      </CardTitle>
                      <CardDescription className="truncate text-xs">
                        {formatHubungan(member.hubungan_kk)} ·{" "}
                        {member.hasAccount ? "Punya Akun" : "Data Penduduk"}
                      </CardDescription>
                    </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge variant={statusBadge.variant}>
                      {member.status_anggota === "PENDING_RT" &&
                      actorRole === "RT"
                        ? "Menunggu RW"
                        : statusBadge.label}
                    </Badge>
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </div>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {visibleChangeRequests.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Pengajuan Perubahan ({visibleChangeRequests.length})
          </h2>
          <div className="flex flex-col gap-2">
            {visibleChangeRequests.map((req) => (
              <Card key={req.id} className="py-3">
                <CardHeader className="flex-row items-start justify-between gap-2 px-4">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <CardTitle className="truncate text-xs">
                      {JENIS_PERUBAHAN_LABEL[req.jenis]}
                    </CardTitle>
                    <CardDescription className="truncate text-xs">
                      {req.target_user
                        ? req.target_user.nama_lengkap
                        : `KK ${family.kk.no_kk}`}
                      {req.status === "REJECTED" && req.rejected_reason
                        ? ` · Ditolak: ${req.rejected_reason}`
                        : ""}
                    </CardDescription>
                  </div>
                  <Badge
                    variant={req.status === "PENDING_RT" ? "warning" : "danger"}
                    className="shrink-0"
                  >
                    {req.status === "PENDING_RT"
                      ? actorRole === "RT"
                        ? "Menunggu RW"
                        : "Menunggu RT"
                      : "Ditolak"}
                  </Badge>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      )}

      {family.archivedMembers.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Arsip Anggota ({family.archivedMembers.length})
          </h2>
          <div className="flex flex-col gap-2">
            {family.archivedMembers.map((member) => {
              const badge = MEMBER_STATUS_BADGE[member.status_anggota];
              return (
                <Card key={member.id} className="bg-muted py-3">
                  <CardHeader className="flex-row items-center justify-between gap-2 px-4">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <CardTitle className="truncate text-xs">
                        {member.nama_lengkap}
                      </CardTitle>
                      <CardDescription className="truncate text-[11px]">
                        NIK {member.nik ?? "-"}
                      </CardDescription>
                    </div>
                    <Badge variant={badge.variant} className="shrink-0">
                      {badge.label}
                    </Badge>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Sheet Tambah Anggota */}
      <Sheet open={addSheetOpen} onOpenChange={setAddSheetOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
        >
          <SheetHeader className="text-left">
            <SheetTitle>Tambah Anggota Keluarga</SheetTitle>
            <SheetDescription className="text-xs">
              {actorRole === "RW"
                ? "Anggota keluarga baru langsung aktif tanpa persetujuan."
                : `Menunggu persetujuan ${approverLabel} sebelum aktif.`}
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleAddMember} className="flex flex-col gap-4 px-4 pb-4">
            <MemberFields
              idPrefix="sheet-add-member"
              value={newMember}
              onChange={(patch) =>
                setNewMember((prev) => ({ ...prev, ...patch }))
              }
              allowAccountToggle
            />
            <Button type="submit" size="lg" disabled={isBusy} className="w-full">
              {isBusy && <Spinner data-icon="inline-start" />}
              <span>
                {isBusy
                  ? "Menyimpan..."
                  : actorRole === "RW"
                    ? "Simpan Anggota"
                    : `Kirim ke ${approverLabel}`}
              </span>
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* Sheet Edit KK */}
      <Sheet open={editKkSheetOpen} onOpenChange={setEditKkSheetOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
        >
          <SheetHeader className="text-left">
            <SheetTitle>Edit Data KK</SheetTitle>
            <SheetDescription className="text-xs">
              {actorRole === "RW"
                ? "Perubahan data KK langsung tersimpan."
                : `Perubahan berlaku setelah disetujui ${approverLabel}.`}
            </SheetDescription>
          </SheetHeader>
          <form
            onSubmit={handleEditKkSubmit}
            className="flex flex-col gap-4 px-4 pb-4"
          >
            <FieldGroup className="gap-3">
              <Field>
                <FieldLabel htmlFor="edit-kk-no">Nomor KK (16 angka)</FieldLabel>
                <Input
                  id="edit-kk-no"
                  inputMode="numeric"
                  maxLength={16}
                  required
                  value={draftNoKk}
                  onChange={(event) =>
                    setDraftNoKk(
                      event.target.value.replace(/\D/g, "").slice(0, 16)
                    )
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="edit-kk-alamat">Alamat Lengkap</FieldLabel>
                <Textarea
                  id="edit-kk-alamat"
                  rows={3}
                  required
                  value={draftAlamat}
                  onChange={(event) => setDraftAlamat(event.target.value)}
                />
              </Field>
            </FieldGroup>
            <Button type="submit" size="lg" disabled={isBusy} className="w-full">
              {isBusy && <Spinner data-icon="inline-start" />}
              <span>{isBusy ? "Menyimpan..." : submitChangeLabel}</span>
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* Sheet Detail & Aksi Anggota */}
      <Sheet
        open={Boolean(activeMember)}
        onOpenChange={(open) => {
          if (!open) {
            setActiveMember(null);
          }
        }}
      >
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
        >
          {activeMember && (
            <>
              <SheetHeader className="text-left">
                <div className="flex items-center gap-2">
                  <SheetTitle className="truncate">
                    {activeMember.nama_lengkap}
                  </SheetTitle>
                  <Badge
                    variant={
                      MEMBER_STATUS_BADGE[activeMember.status_anggota].variant
                    }
                  >
                    {MEMBER_STATUS_BADGE[activeMember.status_anggota].label}
                  </Badge>
                </div>
                <SheetDescription className="text-xs">
                  {formatHubungan(activeMember.hubungan_kk)} ·{" "}
                  {activeMember.hasAccount
                    ? "Punya Akun Login"
                    : "Data Penduduk"}
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-col gap-3 px-4 pb-4">
                {memberMode === "view" && (
                  <>
                    <div className="flex flex-col gap-2 rounded-lg bg-muted p-3.5 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">NIK</span>
                        <span className="font-semibold">
                          {activeMember.nik ?? "-"}
                        </span>
                      </div>
                      <Separator />
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">
                          Jenis Kelamin
                        </span>
                        <span className="font-semibold">
                          {formatGender(activeMember.jenis_kelamin)}
                        </span>
                      </div>
                      <Separator />
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">
                          Tanggal Lahir
                        </span>
                        <span className="font-semibold">
                          {formatDateId(activeMember.tanggal_lahir)}
                        </span>
                      </div>
                      {activeMember.email && (
                        <>
                          <Separator />
                          <div className="flex justify-between gap-2">
                            <span className="text-muted-foreground">Email</span>
                            <span className="truncate font-semibold">
                              {activeMember.email}
                            </span>
                          </div>
                        </>
                      )}
                      {activeMember.no_hp && (
                        <>
                          <Separator />
                          <div className="flex justify-between gap-2">
                            <span className="text-muted-foreground">No. HP</span>
                            <span className="font-semibold">
                              {activeMember.no_hp}
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    {activeMember.status_anggota === "REJECTED" &&
                      activeMember.member_rejected_reason && (
                        <Alert variant="destructive">
                          <XCircle />
                          <AlertDescription className="text-xs">
                            <strong>Alasan ditolak:</strong>{" "}
                            {activeMember.member_rejected_reason}
                          </AlertDescription>
                        </Alert>
                      )}

                    {family.isKepalaKeluarga &&
                      activeMember.status_anggota === "APPROVED" && (
                        <div className="flex flex-col gap-2 pt-1">
                          <Button
                            type="button"
                            size="lg"
                            onClick={() => setMemberMode("edit")}
                            className="w-full"
                          >
                            <Pencil data-icon="inline-start" />
                            <span>Edit Data Anggota</span>
                          </Button>

                          {!activeMember.hasAccount && (
                            <Button
                              type="button"
                              variant="outline"
                              size="lg"
                              onClick={() => setMemberMode("account")}
                              className="w-full"
                            >
                              <UserPlus data-icon="inline-start" />
                              <span>Buatkan Akun Login</span>
                            </Button>
                          )}

                          {activeMember.id !== currentUserId &&
                            activeMember.role !== "RW" && (
                              <Button
                                type="button"
                                variant="outline"
                                size="lg"
                                onClick={() => setMemberMode("delete")}
                                className="w-full text-destructive hover:bg-danger-subtle hover:text-destructive"
                              >
                                <Trash2 data-icon="inline-start" />
                                <span>Hapus dari KK (Meninggal / Pindah)</span>
                              </Button>
                            )}
                        </div>
                      )}
                  </>
                )}

                {memberMode === "edit" && (
                  <form
                    onSubmit={handleEditMemberSubmit}
                    className="flex flex-col gap-3.5"
                  >
                    <FieldGroup className="gap-3">
                      <Field>
                        <FieldLabel htmlFor="m-edit-nama">
                          Nama Lengkap
                        </FieldLabel>
                        <Input
                          id="m-edit-nama"
                          required
                          value={editNama}
                          onChange={(event) => setEditNama(event.target.value)}
                        />
                      </Field>

                      <Field>
                        <FieldLabel htmlFor="m-edit-nik">
                          NIK (16 angka)
                        </FieldLabel>
                        <Input
                          id="m-edit-nik"
                          inputMode="numeric"
                          maxLength={16}
                          required
                          value={editNik}
                          onChange={(event) =>
                            setEditNik(
                              event.target.value.replace(/\D/g, "").slice(0, 16)
                            )
                          }
                        />
                      </Field>

                      <div className="grid grid-cols-2 gap-3">
                        <Field>
                          <FieldLabel htmlFor="m-edit-jk">
                            Jenis Kelamin
                          </FieldLabel>
                          <Select
                            value={editJk}
                            onValueChange={(val) =>
                              setEditJk(val as JenisKelamin)
                            }
                          >
                            <SelectTrigger id="m-edit-jk" className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectGroup>
                                <SelectItem value="LAKI_LAKI">
                                  Laki-laki
                                </SelectItem>
                                <SelectItem value="PEREMPUAN">
                                  Perempuan
                                </SelectItem>
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                        </Field>

                        <Field>
                          <FieldLabel htmlFor="m-edit-tgl">
                            Tanggal Lahir
                          </FieldLabel>
                          <Input
                            id="m-edit-tgl"
                            type="date"
                            required
                            value={editTgl}
                            onChange={(event) => setEditTgl(event.target.value)}
                          />
                        </Field>
                      </div>

                      <Field>
                        <FieldLabel htmlFor="m-edit-hub">
                          Hubungan KK
                        </FieldLabel>
                        <Select
                          value={editHubungan}
                          onValueChange={(val) =>
                            setEditHubungan(val as HubunganKK)
                          }
                        >
                          <SelectTrigger id="m-edit-hub" className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="KEPALA_KELUARGA">
                                Kepala Keluarga
                              </SelectItem>
                              <SelectItem value="ANGGOTA">
                                Anggota Keluarga
                              </SelectItem>
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </Field>

                      <Field>
                        <FieldLabel htmlFor="m-edit-hp">
                          No. HP (Opsional)
                        </FieldLabel>
                        <Input
                          id="m-edit-hp"
                          type="tel"
                          value={editHp}
                          onChange={(event) => setEditHp(event.target.value)}
                          placeholder="0812xxxxxxxx"
                        />
                      </Field>
                    </FieldGroup>

                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => setMemberMode("view")}
                      >
                        Kembali
                      </Button>
                      <Button type="submit" disabled={isBusy}>
                        {isBusy && <Spinner data-icon="inline-start" />}
                        <span>{isBusy ? "Menyimpan..." : submitChangeLabel}</span>
                      </Button>
                    </div>
                  </form>
                )}

                {memberMode === "account" && (
                  <form
                    onSubmit={handleActivateAccount}
                    className="flex flex-col gap-3.5"
                  >
                    <FieldGroup className="gap-3">
                      <Field>
                        <FieldLabel htmlFor="m-acc-email">
                          Alamat Email Login
                        </FieldLabel>
                        <Input
                          id="m-acc-email"
                          type="email"
                          required
                          value={accountEmail}
                          onChange={(event) =>
                            setAccountEmail(event.target.value)
                          }
                          placeholder="nama@email.com"
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="m-acc-pw">
                          Kata Sandi (min. 6 karakter)
                        </FieldLabel>
                        <PasswordInput
                          id="m-acc-pw"
                          required
                          value={accountPassword}
                          onChange={(event) =>
                            setAccountPassword(event.target.value)
                          }
                          placeholder="Buat kata sandi"
                        />
                      </Field>
                    </FieldGroup>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => setMemberMode("view")}
                      >
                        Kembali
                      </Button>
                      <Button type="submit" disabled={isBusy}>
                        {isBusy && <Spinner data-icon="inline-start" />}
                        <span>Buat Akun</span>
                      </Button>
                    </div>
                  </form>
                )}

                {memberMode === "delete" && (
                  <form
                    onSubmit={handleDeleteMemberSubmit}
                    className="flex flex-col gap-3.5"
                  >
                    <Alert variant="warning">
                      <Trash2 />
                      <AlertDescription className="text-xs">
                        {actorRole === "RW"
                          ? "Anggota akan langsung diarsipkan dan akunnya dinonaktifkan."
                          : `Anggota akan diarsipkan dari KK aktif dan akunnya dinonaktifkan setelah disetujui ${approverLabel}.`}
                      </AlertDescription>
                    </Alert>

                    <FieldGroup className="gap-3">
                      <Field>
                        <FieldLabel htmlFor="m-del-reason">Alasan</FieldLabel>
                        <Select
                          value={alasanHapus}
                          onValueChange={(val) =>
                            setAlasanHapus(val as "MENINGGAL" | "PINDAH")
                          }
                        >
                          <SelectTrigger id="m-del-reason" className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="MENINGGAL">
                                Meninggal Dunia
                              </SelectItem>
                              <SelectItem value="PINDAH">
                                Pindah Domisili / Pindah KK
                              </SelectItem>
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="m-del-note">
                          Keterangan Tambahan (Opsional)
                        </FieldLabel>
                        <Textarea
                          id="m-del-note"
                          rows={2}
                          value={keteranganHapus}
                          onChange={(event) =>
                            setKeteranganHapus(event.target.value)
                          }
                          placeholder="Contoh: Tanggal kejadian atau keterangan surat"
                        />
                      </Field>
                    </FieldGroup>

                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => setMemberMode("view")}
                      >
                        Kembali
                      </Button>
                      <Button
                        type="submit"
                        variant="destructive"
                        disabled={isBusy}
                      >
                        {isBusy && <Spinner data-icon="inline-start" />}
                        <span>{isBusy ? "Memproses..." : submitDeleteLabel}</span>
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
