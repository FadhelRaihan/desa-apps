"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  HubunganKK,
  JenisKelamin,
  JenisPerubahanData,
  KKStatus,
  Role,
  StatusAnggota,
  StatusPerubahanData,
} from "@prisma/client";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  FileEdit,
  KeyRound,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { formatDateId, formatGender, formatHubungan } from "@/lib/format-warga";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import type {
  DeleteMemberPayload,
  EditKkPayload,
  EditMemberPayload,
} from "@/services/perubahan-data.service";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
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
import { Field, FieldLabel } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

export interface KkItemDto {
  id: string;
  no_kk: string;
  alamat_lengkap: string;
  status: KKStatus;
  rejected_reason: string | null;
  created_at: string;
  rt: { id: string; nomor_rt: number };
  users: Array<{
    id: string;
    nama_lengkap: string;
    nik: string | null;
    jenis_kelamin: JenisKelamin | null;
    tanggal_lahir: string | null;
    email: string | null;
    role: Role;
    hubungan_kk: HubunganKK;
    no_hp: string | null;
    status_anggota: StatusAnggota;
    is_active: boolean;
  }>;
}

export interface PendingMemberDto {
  id: string;
  nama_lengkap: string;
  nik: string | null;
  jenis_kelamin: JenisKelamin | null;
  tanggal_lahir: string | null;
  email: string | null;
  hubungan_kk: HubunganKK;
  no_hp: string | null;
  status_anggota: StatusAnggota;
  member_rejected_reason: string | null;
  created_at: string;
  rt: { id: string; nomor_rt: number };
  kk: { id: string; no_kk: string; alamat_lengkap: string };
}

export interface ChangeRequestApproverDto {
  id: string;
  jenis: JenisPerubahanData;
  status: StatusPerubahanData;
  payload: Record<string, unknown>;
  rejected_reason: string | null;
  created_at: string;
  rt: { id: string; nomor_rt: number };
  kk: { id: string; no_kk: string; alamat_lengkap: string };
  requester: { id: string; nama_lengkap: string };
  target_user: { id: string; nama_lengkap: string } | null;
}

interface WargaApprovalClientProps {
  initialItems: KkItemDto[];
  initialPendingMembers: PendingMemberDto[];
  initialChangeRequests: ChangeRequestApproverDto[];
  actorRole: Role;
}

const KK_BADGE: Record<
  KKStatus,
  { label: string; variant: "warning" | "info" | "success" | "danger" }
> = {
  PENDING_RT: { label: "Menunggu RT", variant: "warning" },
  APPROVED_RT: { label: "Menunggu RW", variant: "info" },
  APPROVED: { label: "Aktif", variant: "success" },
  REJECTED: { label: "Ditolak", variant: "danger" },
};

const REQ_BADGE: Record<
  StatusAnggota | StatusPerubahanData,
  { label: string; variant: "warning" | "success" | "danger" | "outline" }
> = {
  PENDING_RT: { label: "Menunggu RT", variant: "warning" },
  APPROVED: { label: "Disetujui", variant: "success" },
  REJECTED: { label: "Ditolak", variant: "danger" },
  MENINGGAL: { label: "Meninggal", variant: "outline" },
  PINDAH: { label: "Pindah", variant: "outline" },
};

const JENIS_LABEL: Record<JenisPerubahanData, string> = {
  EDIT_PRIBADI: "Edit Data Pribadi",
  EDIT_KK: "Edit Data KK",
  EDIT_ANGGOTA: "Edit Data Anggota",
  HAPUS_ANGGOTA: "Hapus Anggota",
};

type SelectedSheet =
  | { kind: "kk"; data: KkItemDto }
  | { kind: "member"; data: PendingMemberDto }
  | { kind: "change"; data: ChangeRequestApproverDto };

export function WargaApprovalClient({
  initialItems,
  initialPendingMembers,
  initialChangeRequests,
  actorRole,
}: WargaApprovalClientProps) {
  const router = useRouter();
  const [items, setItems] = useState<KkItemDto[]>(initialItems);
  const [members, setMembers] = useState<PendingMemberDto[]>(
    initialPendingMembers
  );
  const [changeRequests, setChangeRequests] = useState<
    ChangeRequestApproverDto[]
  >(initialChangeRequests);

  const [selected, setSelected] = useState<SelectedSheet | null>(null);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>();

  const pendingItems = items.filter((item) => {
    if (actorRole === "RT") {
      return item.status === "PENDING_RT";
    }
    return item.status === "APPROVED_RT" || item.status === "PENDING_RT";
  });

  const pendingMembersCount = members.filter(
    (m) => m.status_anggota === "PENDING_RT"
  ).length;
  const pendingChangesCount = changeRequests.filter(
    (c) => c.status === "PENDING_RT"
  ).length;

  async function refreshAll() {
    const [kkRes, memberRes, changeRes] = await Promise.all([
      fetch("/api/warga/kk"),
      fetch("/api/warga/anggota"),
      fetch("/api/warga/perubahan"),
    ]);

    const kkJson = (await kkRes.json()) as {
      ok: boolean;
      data?: { items: KkItemDto[] };
    };
    const memberJson = (await memberRes.json()) as {
      ok: boolean;
      data?: { items: PendingMemberDto[] };
    };
    const changeJson = (await changeRes.json()) as {
      ok: boolean;
      data?: { items: ChangeRequestApproverDto[] };
    };

    if (kkRes.ok && kkJson.ok && kkJson.data?.items) {
      setItems(kkJson.data.items);
    }
    if (memberRes.ok && memberJson.ok && memberJson.data?.items) {
      setMembers(memberJson.data.items);
    }
    if (changeRes.ok && changeJson.ok && changeJson.data?.items) {
      setChangeRequests(changeJson.data.items);
    }
    router.refresh();
  }

  function openSheet(next: SelectedSheet) {
    setSelected(next);
    setShowRejectBox(false);
    setRejectReason("");
  }

  async function handleAction(
    url: string,
    method: "PATCH",
    body?: Record<string, unknown>,
    successMsg = "Berhasil diproses."
  ) {
    setFeedback(null);
    setIsBusy(true);
    try {
      const response = await fetch(url, {
        method,
        ...(body
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {}),
      });
      const json = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal memproses permintaan.",
        });
        return;
      }

      setSelected(null);
      setShowRejectBox(false);
      setRejectReason("");
      setFeedback({ type: "success", message: successMsg });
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

  function renderKkCardList(list: KkItemDto[], emptyTitle: string) {
    if (list.length === 0) {
      return (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users />
            </EmptyMedia>
            <EmptyTitle className="text-sm">{emptyTitle}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      );
    }

    return (
      <div className="flex flex-col gap-2.5">
        {list.map((item) => {
          const badge = KK_BADGE[item.status];
          return (
            <Card
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => openSheet({ kind: "kk", data: item })}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  openSheet({ kind: "kk", data: item });
                }
              }}
              className="cursor-pointer py-3 transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.99]"
            >
              <CardHeader className="flex-row items-center justify-between gap-2 px-4">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <CardTitle className="truncate text-sm">
                    KK {item.no_kk}
                  </CardTitle>
                  <CardDescription className="truncate text-xs">
                    RT {String(item.rt.nomor_rt).padStart(2, "0")} ·{" "}
                    {item.users.length} anggota · {item.alamat_lengkap}
                  </CardDescription>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </div>
              </CardHeader>
            </Card>
          );
        })}
      </div>
    );
  }

  function renderMembersAndChangesTab() {
    if (members.length === 0 && changeRequests.length === 0) {
      return (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UserPlus />
            </EmptyMedia>
            <EmptyTitle className="text-sm">
              Belum ada pengajuan anggota atau perubahan data
            </EmptyTitle>
          </EmptyHeader>
        </Empty>
      );
    }

    return (
      <div className="flex flex-col gap-4">
        {changeRequests.length > 0 && (
          <div className="flex flex-col gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Perubahan &amp; Hapus Data ({changeRequests.length})
            </h2>
            <div className="flex flex-col gap-2.5">
              {changeRequests.map((req) => {
                const badge = REQ_BADGE[req.status];
                const targetLabel =
                  req.jenis === "EDIT_KK"
                    ? `KK ${req.kk.no_kk}`
                    : (req.target_user?.nama_lengkap ??
                      (req.payload.target_nama as string | undefined) ??
                      "Warga");

                return (
                  <Card
                    key={req.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => openSheet({ kind: "change", data: req })}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openSheet({ kind: "change", data: req });
                      }
                    }}
                    className="cursor-pointer py-3 transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.99]"
                  >
                    <CardHeader className="flex-row items-center justify-between gap-2 px-4">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <CardTitle className="flex items-center gap-1.5 truncate text-sm">
                          <FileEdit className="size-3.5 shrink-0 text-primary" />
                          <span className="truncate">{targetLabel}</span>
                        </CardTitle>
                        <CardDescription className="truncate text-xs">
                          {JENIS_LABEL[req.jenis]} · RT{" "}
                          {String(req.rt.nomor_rt).padStart(2, "0")}
                        </CardDescription>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                        <ChevronRight className="size-4 text-muted-foreground" />
                      </div>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {members.length > 0 && (
          <div className="flex flex-col gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Anggota Keluarga Baru ({members.length})
            </h2>
            <div className="flex flex-col gap-2.5">
              {members.map((member) => {
                const badge = REQ_BADGE[member.status_anggota];
                return (
                  <Card
                    key={member.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => openSheet({ kind: "member", data: member })}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openSheet({ kind: "member", data: member });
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
                          KK {member.kk.no_kk} · RT{" "}
                          {String(member.rt.nomor_rt).padStart(2, "0")}
                        </CardDescription>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                        <ChevronRight className="size-4 text-muted-foreground" />
                      </div>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  function renderRejectControls(onConfirm: () => void) {
    if (showRejectBox) {
      return (
        <div className="flex w-full flex-col gap-2.5 rounded-lg border border-danger-subtle-border bg-danger-subtle p-3">
          <Field>
            <FieldLabel
              htmlFor="sheet-reject-reason"
              className="text-xs text-danger-subtle-foreground"
            >
              Alasan Penolakan (Wajib)
            </FieldLabel>
            <Textarea
              id="sheet-reject-reason"
              rows={2}
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="Tulis alasan penolakan..."
              className="bg-background text-xs"
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => {
                setShowRejectBox(false);
                setRejectReason("");
              }}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isBusy || rejectReason.trim().length < 3}
              onClick={onConfirm}
            >
              Konfirmasi Tolak
            </Button>
          </div>
        </div>
      );
    }

    return (
      <Button
        type="button"
        variant="outline"
        size="lg"
        disabled={isBusy}
        onClick={() => setShowRejectBox(true)}
        className="w-full text-destructive hover:bg-danger-subtle hover:text-destructive"
      >
        <XCircle data-icon="inline-start" />
        <span>Tolak</span>
      </Button>
    );
  }

  function renderChangeDiff(req: ChangeRequestApproverDto) {
    if (req.jenis === "HAPUS_ANGGOTA") {
      const p = req.payload as unknown as DeleteMemberPayload;
      return (
        <div className="flex flex-col gap-2 rounded-lg bg-muted p-3.5 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Anggota</span>
            <span className="font-semibold">{p.target_nama}</span>
          </div>
          <Separator />
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">NIK</span>
            <span className="font-semibold">{p.target_nik ?? "-"}</span>
          </div>
          <Separator />
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Alasan</span>
            <Badge variant="danger">
              {p.alasan_hapus === "MENINGGAL"
                ? "Meninggal Dunia"
                : "Pindah Domisili"}
            </Badge>
          </div>
          {p.keterangan && (
            <>
              <Separator />
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground">Keterangan</span>
                <span className="font-semibold">{p.keterangan}</span>
              </div>
            </>
          )}
        </div>
      );
    }

    if (req.jenis === "EDIT_KK") {
      const p = req.payload as unknown as EditKkPayload;
      const rows = [
        { label: "Nomor KK", before: p.before.no_kk, after: p.after.no_kk },
        {
          label: "Alamat",
          before: p.before.alamat_lengkap,
          after: p.after.alamat_lengkap,
        },
      ].filter((r) => r.before !== r.after);

      return renderDiffRows(rows);
    }

    const p = req.payload as unknown as EditMemberPayload;
    const rows = [
      {
        label: "Nama",
        before: p.before.nama_lengkap,
        after: p.after.nama_lengkap,
      },
      {
        label: "NIK",
        before: p.before.nik ?? "-",
        after: p.after.nik ?? "-",
      },
      {
        label: "Jenis Kelamin",
        before: formatGender(p.before.jenis_kelamin),
        after: formatGender(p.after.jenis_kelamin),
      },
      {
        label: "Tanggal Lahir",
        before: formatDateId(p.before.tanggal_lahir),
        after: formatDateId(p.after.tanggal_lahir),
      },
      ...(p.before.hubungan_kk && p.after.hubungan_kk
        ? [
            {
              label: "Hubungan KK",
              before: formatHubungan(p.before.hubungan_kk),
              after: formatHubungan(p.after.hubungan_kk),
            },
          ]
        : []),
      {
        label: "No. HP",
        before: p.before.no_hp ?? "-",
        after: p.after.no_hp ?? "-",
      },
    ].filter((r) => r.before !== r.after);

    return renderDiffRows(rows);
  }

  function renderDiffRows(
    rows: Array<{ label: string; before: string; after: string }>
  ) {
    if (rows.length === 0) {
      return (
        <p className="text-xs text-muted-foreground">
          Tidak ada perbedaan nilai yang tercatat.
        </p>
      );
    }

    return (
      <div className="flex flex-col gap-2 rounded-lg bg-muted p-3.5 text-xs">
        {rows.map((row, index) => (
          <div key={row.label} className="flex flex-col gap-1">
            {index > 0 && <Separator className="my-1" />}
            <span className="font-semibold text-muted-foreground">
              {row.label}
            </span>
            <p>
              <span className="line-through text-muted-foreground">
                {row.before}
              </span>{" "}
              <span className="font-semibold text-foreground">
                → {row.after}
              </span>
            </p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3.5">
      <Button
        asChild
        variant="secondary"
        size="lg"
        className="w-full justify-between"
      >
        <Link href="/warga/persetujuan-sandi">
          <span className="flex items-center gap-2">
            <KeyRound />
            <span>Persetujuan Ubah Kata Sandi</span>
          </span>
          <ChevronRight data-icon="inline-end" />
        </Link>
      </Button>

      {feedback && (
        <Alert variant={feedback.type}>
          {feedback.type === "success" ? <CheckCircle2 /> : <XCircle />}
          <AlertDescription className="text-xs">
            {feedback.message}
          </AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="pending" className="w-full gap-3.5">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="pending" className="text-xs">
            KK ({pendingItems.length})
          </TabsTrigger>
          <TabsTrigger value="members" className="text-xs">
            Anggota ({pendingMembersCount + pendingChangesCount})
          </TabsTrigger>
          <TabsTrigger value="all" className="text-xs">
            Semua ({items.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          {renderKkCardList(
            pendingItems,
            "Tidak ada pengajuan KK yang menunggu persetujuan"
          )}
        </TabsContent>

        <TabsContent value="members">
          {renderMembersAndChangesTab()}
        </TabsContent>

        <TabsContent value="all">
          {renderKkCardList(items, "Belum ada data KK terdaftar")}
        </TabsContent>
      </Tabs>

      {/* Detail & Approval Sheet */}
      <Sheet
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
            setShowRejectBox(false);
          }
        }}
      >
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
        >
          {selected?.kind === "kk" && (
            <>
              <SheetHeader className="text-left">
                <div className="flex items-center gap-2">
                  <SheetTitle>KK {selected.data.no_kk}</SheetTitle>
                  <Badge variant={KK_BADGE[selected.data.status].variant}>
                    {KK_BADGE[selected.data.status].label}
                  </Badge>
                </div>
                <SheetDescription className="text-xs">
                  RT {String(selected.data.rt.nomor_rt).padStart(2, "0")} ·{" "}
                  {selected.data.alamat_lengkap}
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-col gap-3 px-4 pb-4">
                {actorRole === "RW" &&
                  selected.data.status === "PENDING_RT" && (
                    <Alert variant="warning">
                      <Clock />
                      <AlertDescription className="text-xs">
                        Belum diproses RT. Anda dapat menyetujui langsung
                        sebagai fallback Ketua RW.
                      </AlertDescription>
                    </Alert>
                  )}

                <div className="flex flex-col gap-2 rounded-lg bg-muted p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Anggota ({selected.data.users.length})
                  </p>
                  {selected.data.users.map((member, idx) => (
                    <div key={member.id} className="flex flex-col gap-1.5">
                      {idx > 0 && <Separator />}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 text-xs">
                          <p className="truncate font-semibold">
                            {member.nama_lengkap}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            NIK {member.nik ?? "-"} ·{" "}
                            {formatGender(member.jenis_kelamin)} ·{" "}
                            {formatDateId(member.tanggal_lahir)}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {member.email ?? "Tanpa akun login"}
                          </p>
                        </div>
                        <Badge variant="outline" className="shrink-0">
                          {formatHubungan(member.hubungan_kk)}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>

                {selected.data.status === "REJECTED" &&
                  selected.data.rejected_reason && (
                    <Alert variant="destructive">
                      <XCircle />
                      <AlertDescription className="text-xs">
                        <strong>Alasan ditolak:</strong>{" "}
                        {selected.data.rejected_reason}
                      </AlertDescription>
                    </Alert>
                  )}

                {(actorRole === "RW"
                  ? selected.data.status === "APPROVED_RT" ||
                    selected.data.status === "PENDING_RT"
                  : selected.data.status === "PENDING_RT") && (
                  <div className="flex flex-col gap-2 pt-1">
                    <Button
                      type="button"
                      size="lg"
                      disabled={isBusy}
                      onClick={() =>
                        handleAction(
                          `/api/warga/kk/${selected.data.id}/approve`,
                          "PATCH",
                          undefined,
                          actorRole === "RT"
                            ? "Pendaftaran KK diteruskan ke Ketua RW."
                            : "Pendaftaran KK disetujui & akun aktif."
                        )
                      }
                      className="w-full"
                    >
                      {isBusy ? (
                        <Spinner data-icon="inline-start" />
                      ) : (
                        <CheckCircle2 data-icon="inline-start" />
                      )}
                      <span>
                        {actorRole === "RT"
                          ? "Setujui & Teruskan ke RW"
                          : "Setujui & Aktifkan Akun"}
                      </span>
                    </Button>

                    {renderRejectControls(() =>
                      handleAction(
                        `/api/warga/kk/${selected.data.id}/reject`,
                        "PATCH",
                        { reason: rejectReason.trim() },
                        "Pendaftaran KK ditolak."
                      )
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {selected?.kind === "member" && (
            <>
              <SheetHeader className="text-left">
                <div className="flex items-center gap-2">
                  <SheetTitle>{selected.data.nama_lengkap}</SheetTitle>
                  <Badge
                    variant={REQ_BADGE[selected.data.status_anggota].variant}
                  >
                    {REQ_BADGE[selected.data.status_anggota].label}
                  </Badge>
                </div>
                <SheetDescription className="text-xs">
                  Anggota Baru · KK {selected.data.kk.no_kk} · RT{" "}
                  {String(selected.data.rt.nomor_rt).padStart(2, "0")}
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-col gap-3 px-4 pb-4">
                <div className="flex flex-col gap-2 rounded-lg bg-muted p-3.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">NIK</span>
                    <span className="font-semibold">
                      {selected.data.nik ?? "-"}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Jenis Kelamin</span>
                    <span className="font-semibold">
                      {formatGender(selected.data.jenis_kelamin)}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Tanggal Lahir</span>
                    <span className="font-semibold">
                      {formatDateId(selected.data.tanggal_lahir)}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Status Akun</span>
                    <span className="font-semibold">
                      {selected.data.email ?? "Data penduduk (tanpa akun)"}
                    </span>
                  </div>
                </div>

                {selected.data.status_anggota === "PENDING_RT" && (
                  <div className="flex flex-col gap-2 pt-1">
                    <Button
                      type="button"
                      size="lg"
                      disabled={isBusy}
                      onClick={() =>
                        handleAction(
                          `/api/warga/anggota/${selected.data.id}/approve`,
                          "PATCH",
                          undefined,
                          "Anggota keluarga baru telah disetujui."
                        )
                      }
                      className="w-full"
                    >
                      {isBusy ? (
                        <Spinner data-icon="inline-start" />
                      ) : (
                        <CheckCircle2 data-icon="inline-start" />
                      )}
                      <span>Setujui Anggota Keluarga</span>
                    </Button>

                    {renderRejectControls(() =>
                      handleAction(
                        `/api/warga/anggota/${selected.data.id}/reject`,
                        "PATCH",
                        { reason: rejectReason.trim() },
                        "Pengajuan anggota ditolak."
                      )
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {selected?.kind === "change" && (
            <>
              <SheetHeader className="text-left">
                <div className="flex items-center gap-2">
                  <SheetTitle>{JENIS_LABEL[selected.data.jenis]}</SheetTitle>
                  <Badge variant={REQ_BADGE[selected.data.status].variant}>
                    {REQ_BADGE[selected.data.status].label}
                  </Badge>
                </div>
                <SheetDescription className="text-xs">
                  Diajukan oleh {selected.data.requester.nama_lengkap} · RT{" "}
                  {String(selected.data.rt.nomor_rt).padStart(2, "0")}
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-col gap-3 px-4 pb-4">
                {renderChangeDiff(selected.data)}

                {selected.data.status === "REJECTED" &&
                  selected.data.rejected_reason && (
                    <Alert variant="destructive">
                      <XCircle />
                      <AlertDescription className="text-xs">
                        <strong>Alasan ditolak:</strong>{" "}
                        {selected.data.rejected_reason}
                      </AlertDescription>
                    </Alert>
                  )}

                {selected.data.status === "PENDING_RT" && (
                  <div className="flex flex-col gap-2 pt-1">
                    <Button
                      type="button"
                      size="lg"
                      disabled={isBusy}
                      onClick={() =>
                        handleAction(
                          `/api/warga/perubahan/${selected.data.id}`,
                          "PATCH",
                          { decision: "APPROVE" },
                          "Perubahan data telah disetujui dan diterapkan."
                        )
                      }
                      className="w-full"
                    >
                      {isBusy ? (
                        <Spinner data-icon="inline-start" />
                      ) : (
                        <CheckCircle2 data-icon="inline-start" />
                      )}
                      <span>Setujui Perubahan</span>
                    </Button>

                    {renderRejectControls(() =>
                      handleAction(
                        `/api/warga/perubahan/${selected.data.id}`,
                        "PATCH",
                        {
                          decision: "REJECT",
                          rejectedReason: rejectReason.trim(),
                        },
                        "Perubahan data ditolak."
                      )
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
