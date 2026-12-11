"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import { CheckCircle2, ChevronRight, UserCog, XCircle } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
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
}

const ASSIGNABLE_ROLES: Array<{
  value: Exclude<Role, "RW">;
  label: string;
}> = [
  { value: "WARGA", label: "Warga Biasa" },
  { value: "RT", label: "Ketua RT" },
  { value: "SEKRETARIS", label: "Sekretaris RW" },
  { value: "BENDAHARA", label: "Bendahara RW" },
];

export function KelolaPengurusClient({
  initialUsers,
}: KelolaPengurusClientProps) {
  const router = useRouter();
  const [users, setUsers] = useState<PengurusUserDto[]>(initialUsers);
  const [search, setSearch] = useState("");
  const [activeUser, setActiveUser] = useState<PengurusUserDto | null>(null);
  const [draftRole, setDraftRole] = useState<Exclude<Role, "RW">>("WARGA");
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>();

  const filteredUsers = users.filter((user) => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) {
      return true;
    }
    return (
      user.nama_lengkap.toLowerCase().includes(keyword) ||
      (user.email ?? "").toLowerCase().includes(keyword)
    );
  });

  function openUserSheet(user: PengurusUserDto) {
    if (user.role === "RW") {
      return;
    }
    setActiveUser(user);
    setDraftRole(user.role);
  }

  async function refreshUsers() {
    const response = await fetch("/api/pengurus");
    const json = (await response.json()) as {
      ok: boolean;
      data?: { users: PengurusUserDto[] };
    };
    if (response.ok && json.ok && json.data?.users) {
      setUsers(json.data.users);
    }
    router.refresh();
  }

  async function handleSaveRole() {
    if (!activeUser || activeUser.role === "RW" || draftRole === activeUser.role) {
      return;
    }

    setFeedback(null);
    setIsSaving(true);
    try {
      const response = await fetch(`/api/pengurus/${activeUser.id}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: draftRole }),
      });
      const json = (await response.json()) as { ok: boolean; error?: string };

      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal mengubah jabatan pengurus.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: `Jabatan ${activeUser.nama_lengkap} diperbarui menjadi ${draftRole}.`,
      });
      setActiveUser(null);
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

  return (
    <div className="flex flex-col gap-3.5">
      <Field>
        <FieldLabel htmlFor="search-warga" className="sr-only">
          Cari nama atau email warga
        </FieldLabel>
        <Input
          id="search-warga"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cari nama atau email warga..."
        />
      </Field>

      {feedback && (
        <Alert variant={feedback.type}>
          {feedback.type === "success" ? <CheckCircle2 /> : <XCircle />}
          <AlertDescription className="text-xs">
            {feedback.message}
          </AlertDescription>
        </Alert>
      )}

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
                      RT {String(user.rt.nomor_rt).padStart(2, "0")} ·{" "}
                      {user.email ?? "-"}
                    </CardDescription>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge variant={user.role === "WARGA" ? "outline" : "info"}>
                      {user.role}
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

      <Sheet
        open={Boolean(activeUser)}
        onOpenChange={(open) => {
          if (!open) {
            setActiveUser(null);
          }
        }}
      >
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
        >
          {activeUser && (
            <>
              <SheetHeader className="text-left">
                <SheetTitle>{activeUser.nama_lengkap}</SheetTitle>
                <SheetDescription className="text-xs">
                  RT {String(activeUser.rt.nomor_rt).padStart(2, "0")} · KK{" "}
                  {activeUser.kk.no_kk}
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-col gap-3 px-4 pb-2">
                <Field>
                  <FieldLabel htmlFor="select-role-pengurus">
                    Jabatan di Aplikasi
                  </FieldLabel>
                  <Select
                    value={draftRole}
                    onValueChange={(val) =>
                      setDraftRole(val as Exclude<Role, "RW">)
                    }
                  >
                    <SelectTrigger id="select-role-pengurus" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {ASSIGNABLE_ROLES.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FieldDescription className="text-xs">
                    Data KK tetap aman. User diminta masuk ulang saat jabatan
                    berubah.
                  </FieldDescription>
                </Field>
              </div>

              <SheetFooter>
                <Button
                  type="button"
                  size="lg"
                  disabled={isSaving || draftRole === activeUser.role}
                  onClick={handleSaveRole}
                  className="w-full"
                >
                  {isSaving && <Spinner data-icon="inline-start" />}
                  <span>
                    {isSaving
                      ? "Menyimpan..."
                      : draftRole === activeUser.role
                        ? "Jabatan Tidak Berubah"
                        : "Simpan Jabatan"}
                  </span>
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
