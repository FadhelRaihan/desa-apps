"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Info,
  MapPin,
  UserCog,
  XCircle,
} from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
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
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

export interface PengurusRtDto {
  id: string;
  nomor_rt: number;
}

export interface PengurusUserDto {
  id: string;
  nama_lengkap: string;
  email: string | null;
  role: Role;
  no_hp: string | null;
  rt: { id: string; nomor_rt: number };
  kk: { id: string; no_kk: string; alamat_lengkap: string };
}

interface KelolaPengurusClientProps {
  initialUsers: PengurusUserDto[];
  initialRts: PengurusRtDto[];
}

function formatRt(nomorRt: number): string {
  return `RT ${String(nomorRt).padStart(2, "0")}`;
}

function formatRoleBadge(role: Role, nomorRt: number): string {
  switch (role) {
    case "RW":
      return "Ketua RW";
    case "RT":
      return `Ketua ${formatRt(nomorRt)}`;
    case "SEKRETARIS":
      return "Sekretaris RW";
    case "BENDAHARA":
      return "Bendahara RW";
    case "WARGA":
    default:
      return "Warga";
  }
}

export function KelolaPengurusClient({
  initialUsers,
  initialRts,
}: KelolaPengurusClientProps) {
  const router = useRouter();
  const listSectionRef = useRef<HTMLDivElement | null>(null);
  const [users, setUsers] = useState<PengurusUserDto[]>(initialUsers);
  const [rts, setRts] = useState<PengurusRtDto[]>(initialRts);
  const [selectedRtId, setSelectedRtId] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [activeUser, setActiveUser] = useState<PengurusUserDto | null>(null);
  const [draftRole, setDraftRole] = useState<Exclude<Role, "RW">>("WARGA");
  const [replaceExistingRt, setReplaceExistingRt] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>();

  const selectedRt = rts.find((rt) => rt.id === selectedRtId) ?? null;

  const filteredUsers = users.filter((user) => {
    if (selectedRtId !== "ALL" && user.rt.id !== selectedRtId) {
      return false;
    }
    const keyword = search.trim().toLowerCase();
    if (!keyword) {
      return true;
    }
    return (
      user.nama_lengkap.toLowerCase().includes(keyword) ||
      (user.email ?? "").toLowerCase().includes(keyword)
    );
  });

  const otherRtLeaders = activeUser
    ? users.filter(
        (user) =>
          user.rt.id === activeUser.rt.id &&
          user.role === "RT" &&
          user.id !== activeUser.id
      )
    : [];

  const isCleanupReplacement =
    draftRole === "RT" && otherRtLeaders.length > 0 && replaceExistingRt;
  const hasNoEffectiveChange =
    Boolean(activeUser) &&
    draftRole === activeUser?.role &&
    !isCleanupReplacement;
  const blockedByExistingLeader =
    draftRole === "RT" && otherRtLeaders.length > 0 && !replaceExistingRt;

  function focusRtList(rtId: string) {
    setSelectedRtId(rtId);
    setSearch("");
    requestAnimationFrame(() => {
      listSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  function openUserSheet(user: PengurusUserDto) {
    if (user.role === "RW") {
      return;
    }
    setActiveUser(user);
    setDraftRole(user.role);
    setReplaceExistingRt(false);
  }

  async function refreshUsers() {
    const response = await fetch("/api/pengurus");
    const json = (await response.json()) as {
      ok: boolean;
      data?: { users: PengurusUserDto[]; rts?: PengurusRtDto[] };
    };
    if (response.ok && json.ok && json.data) {
      if (json.data.users) {
        setUsers(json.data.users);
      }
      if (json.data.rts) {
        setRts(json.data.rts);
      }
    }
    router.refresh();
  }

  async function handleSaveRole() {
    if (
      !activeUser ||
      activeUser.role === "RW" ||
      hasNoEffectiveChange ||
      blockedByExistingLeader
    ) {
      return;
    }

    setFeedback(null);
    setIsSaving(true);
    try {
      const response = await fetch(`/api/pengurus/${activeUser.id}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: draftRole,
          replaceExistingRt: draftRole === "RT" ? replaceExistingRt : false,
        }),
      });
      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
        data?: {
          replacedLeaders?: Array<{ id: string; nama_lengkap: string }>;
        };
      };

      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal mengubah jabatan pengurus.",
        });
        return;
      }

      const roleLabel = formatRoleBadge(draftRole, activeUser.rt.nomor_rt);
      const replacedNames = (json.data?.replacedLeaders ?? [])
        .map((leader) => leader.nama_lengkap)
        .join(", ");

      setFeedback({
        type: "success",
        message: replacedNames
          ? `${activeUser.nama_lengkap} ditetapkan sebagai ${roleLabel} (menggantikan ${replacedNames}).`
          : `Jabatan ${activeUser.nama_lengkap} diperbarui menjadi ${roleLabel}.`,
      });
      setActiveUser(null);
      setReplaceExistingRt(false);
      await refreshUsers();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Gagal terhubung ke server. Coba lagi.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  const saveButtonLabel = isSaving
    ? "Menyimpan..."
    : activeUser && isCleanupReplacement
      ? `Ganti Ketua ${formatRt(activeUser.rt.nomor_rt)}`
      : activeUser && draftRole === "RT" && draftRole !== activeUser.role
        ? `Tetapkan Ketua ${formatRt(activeUser.rt.nomor_rt)}`
        : hasNoEffectiveChange
          ? "Jabatan Tidak Berubah"
          : "Simpan Jabatan";

  return (
    <div className="flex flex-col gap-4">
      {feedback && (
        <Alert variant={feedback.type}>
          {feedback.type === "success" ? <CheckCircle2 /> : <XCircle />}
          <AlertDescription className="text-xs">
            {feedback.message}
          </AlertDescription>
        </Alert>
      )}

      {rts.length > 0 && (
        <Card className="gap-3 py-3.5">
          <CardHeader className="px-4">
            <div className="flex items-center gap-2">
              <MapPin className="size-4 text-primary" />
              <CardTitle className="text-sm">
                Struktur Ketua RT per Wilayah
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Maksimal 1 Ketua RT per wilayah, dipilih dari warga domisili RT
              tersebut.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 px-4">
            {rts.map((rt) => {
              const rtLeaders = users.filter(
                (user) => user.rt.id === rt.id && user.role === "RT"
              );
              const rtLabel = formatRt(rt.nomor_rt);

              return (
                <div
                  key={rt.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold">{rtLabel}</span>
                      {rtLeaders.length > 1 && (
                        <Badge variant="warning">
                          Duplikat ({rtLeaders.length})
                        </Badge>
                      )}
                    </div>
                    <p
                      className={
                        rtLeaders.length === 0
                          ? "truncate text-xs text-muted-foreground"
                          : "truncate text-xs text-foreground"
                      }
                    >
                      {rtLeaders.length === 0
                        ? "Belum ditunjuk"
                        : rtLeaders
                            .map((leader) => leader.nama_lengkap)
                            .join(", ")}
                    </p>
                  </div>

                  {rtLeaders.length === 0 ? (
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => focusRtList(rt.id)}
                    >
                      Pilih
                    </Button>
                  ) : rtLeaders.length === 1 ? (
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => openUserSheet(rtLeaders[0])}
                    >
                      Ubah
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => focusRtList(rt.id)}
                    >
                      Rapikan
                    </Button>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <div ref={listSectionRef} className="flex scroll-mt-16 flex-col gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <Button
            type="button"
            size="xs"
            variant={selectedRtId === "ALL" ? "default" : "outline"}
            onClick={() => setSelectedRtId("ALL")}
            className="shrink-0"
          >
            Semua RT
          </Button>
          {rts.map((rt) => (
            <Button
              key={rt.id}
              type="button"
              size="xs"
              variant={selectedRtId === rt.id ? "default" : "outline"}
              onClick={() => setSelectedRtId(rt.id)}
              className="shrink-0"
            >
              {formatRt(rt.nomor_rt)}
            </Button>
          ))}
        </div>

        <Field>
          <FieldLabel htmlFor="search-warga" className="sr-only">
            Cari nama atau email warga
          </FieldLabel>
          <Input
            id="search-warga"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={
              selectedRt
                ? `Cari warga domisili ${formatRt(selectedRt.nomor_rt)}...`
                : "Cari nama atau email warga..."
            }
          />
          {selectedRt && (
            <FieldDescription className="text-xs">
              Menampilkan warga domisili {formatRt(selectedRt.nomor_rt)} · ketuk
              warga untuk mengatur jabatan.
            </FieldDescription>
          )}
        </Field>

        {filteredUsers.length === 0 ? (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <UserCog />
              </EmptyMedia>
              <EmptyTitle className="text-sm">
                Warga aktif tidak ditemukan
              </EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-2.5">
            {filteredUsers.map((user) => {
              const isRw = user.role === "RW";
              return (
                <Card
                  key={user.id}
                  role={isRw ? undefined : "button"}
                  tabIndex={isRw ? undefined : 0}
                  onClick={() => openUserSheet(user)}
                  onKeyDown={(event) => {
                    if (!isRw && (event.key === "Enter" || event.key === " ")) {
                      event.preventDefault();
                      openUserSheet(user);
                    }
                  }}
                  className={
                    isRw
                      ? "py-3"
                      : "cursor-pointer py-3 transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.99]"
                  }
                >
                  <CardHeader className="flex-row items-center justify-between gap-2 px-4">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <CardTitle className="truncate text-sm">
                        {user.nama_lengkap}
                      </CardTitle>
                      <CardDescription className="truncate text-xs">
                        Domisili {formatRt(user.rt.nomor_rt)} ·{" "}
                        {user.email ?? "-"}
                      </CardDescription>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge
                        variant={user.role === "WARGA" ? "outline" : "info"}
                      >
                        {formatRoleBadge(user.role, user.rt.nomor_rt)}
                      </Badge>
                      {!isRw && (
                        <ChevronRight className="size-4 text-muted-foreground" />
                      )}
                    </div>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <Sheet
        open={Boolean(activeUser)}
        onOpenChange={(open) => {
          if (!open) {
            setActiveUser(null);
            setReplaceExistingRt(false);
          }
        }}
      >
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85vh] max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
        >
          {activeUser && (
            <>
              <SheetHeader className="text-left">
                <SheetTitle>Atur Jabatan Pengurus</SheetTitle>
                <SheetDescription className="text-xs">
                  {activeUser.nama_lengkap} · Domisili{" "}
                  {formatRt(activeUser.rt.nomor_rt)} · {activeUser.email ?? "-"}
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-col gap-3 px-4 pb-2">
                <Field>
                  <FieldLabel htmlFor="select-role-pengurus">
                    Jabatan di Aplikasi
                  </FieldLabel>
                  <Select
                    value={draftRole}
                    onValueChange={(val) => {
                      setDraftRole(val as Exclude<Role, "RW">);
                      setReplaceExistingRt(false);
                    }}
                  >
                    <SelectTrigger id="select-role-pengurus" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="WARGA">Warga Biasa</SelectItem>
                        <SelectItem value="RT">
                          Ketua {formatRt(activeUser.rt.nomor_rt)}
                        </SelectItem>
                        <SelectItem value="SEKRETARIS">
                          Sekretaris RW
                        </SelectItem>
                        <SelectItem value="BENDAHARA">Bendahara RW</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FieldDescription className="text-xs">
                    Data KK tetap aman. User diminta masuk ulang saat jabatan
                    berubah.
                  </FieldDescription>
                </Field>

                {draftRole === "RT" && otherRtLeaders.length === 0 && (
                  <Alert variant="info">
                    <Info />
                    <AlertDescription className="text-xs">
                      {activeUser.nama_lengkap} akan ditetapkan sebagai{" "}
                      <strong>Ketua {formatRt(activeUser.rt.nomor_rt)}</strong>{" "}
                      sesuai domisili KK. Setiap wilayah RT hanya boleh memiliki
                      1 Ketua RT.
                    </AlertDescription>
                  </Alert>
                )}

                {draftRole === "RT" && otherRtLeaders.length > 0 && (
                  <div className="flex flex-col gap-2.5">
                    <Alert variant="warning">
                      <AlertTriangle />
                      <AlertDescription className="text-xs">
                        {formatRt(activeUser.rt.nomor_rt)} saat ini sudah
                        memiliki Ketua RT:{" "}
                        <strong>
                          {otherRtLeaders
                            .map((leader) => leader.nama_lengkap)
                            .join(", ")}
                        </strong>
                        . Setiap wilayah RT hanya boleh memiliki 1 Ketua RT.
                      </AlertDescription>
                    </Alert>

                    <label
                      htmlFor="replace-existing-rt"
                      className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3"
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-medium">
                          Gantikan sebagai Ketua{" "}
                          {formatRt(activeUser.rt.nomor_rt)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Jabatan{" "}
                          {otherRtLeaders
                            .map((leader) => leader.nama_lengkap)
                            .join(", ")}{" "}
                          otomatis dikembalikan ke Warga Biasa.
                        </span>
                      </div>
                      <Switch
                        id="replace-existing-rt"
                        checked={replaceExistingRt}
                        onCheckedChange={setReplaceExistingRt}
                        className="mt-0.5"
                      />
                    </label>
                  </div>
                )}
              </div>

              <SheetFooter>
                <Button
                  type="button"
                  size="lg"
                  disabled={
                    isSaving || hasNoEffectiveChange || blockedByExistingLeader
                  }
                  onClick={handleSaveRole}
                  className="w-full"
                >
                  {isSaving && <Spinner data-icon="inline-start" />}
                  <span>{saveButtonLabel}</span>
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
