"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2, XCircle } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { DesaAppsLogo } from "@/components/brand/desa-apps-logo";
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
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";

interface RtOption {
  id: string;
  nomor_rt: number;
}

export default function DaftarKkPage() {
  const router = useRouter();
  const [rts, setRts] = useState<RtOption[]>([]);
  const [isLoadingRts, setIsLoadingRts] = useState(true);
  const [noKk, setNoKk] = useState("");
  const [rtId, setRtId] = useState("");
  const [alamatLengkap, setAlamatLengkap] = useState("");
  const [members, setMembers] = useState<MemberFormValue[]>([
    createEmptyMemberForm(true),
  ]);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [errorMessage, setErrorMessage] = useAutoDismissFeedback<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadRts() {
      try {
        const response = await fetch("/api/rt");
        const json = (await response.json()) as {
          ok: boolean;
          data?: { rts: RtOption[] };
        };
        if (active && json.ok && json.data?.rts) {
          setRts(json.data.rts);
          if (json.data.rts.length > 0) {
            setRtId((current) => current || json.data!.rts[0].id);
          }
        }
      } catch {
        if (active) {
          setErrorMessage("Gagal memuat daftar RT. Periksa koneksi Anda.");
        }
      } finally {
        if (active) {
          setIsLoadingRts(false);
        }
      }
    }
    void loadRts();
    return () => {
      active = false;
    };
  }, []);

  function updateMember(index: number, patch: Partial<MemberFormValue>) {
    setMembers((prev) =>
      prev.map((member, itemIndex) =>
        itemIndex === index ? { ...member, ...patch } : member
      )
    );
  }

  function addMember() {
    setMembers((prev) => [...prev, createEmptyMemberForm(false)]);
  }

  function removeMember(index: number) {
    if (members.length <= 1) {
      return;
    }
    setMembers((prev) => prev.filter((_, itemIndex) => itemIndex !== index));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    if (!privacyAccepted) {
      setErrorMessage(
        "Harap centang persetujuan pengelolaan data warga terlebih dahulu."
      );
      return;
    }
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/kk/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noKk: noKk.trim(),
          rtId,
          alamatLengkap: alamatLengkap.trim(),
          members: members.map((member) => ({
            namaLengkap: member.namaLengkap.trim(),
            nik: member.nik.trim(),
            jenisKelamin: member.jenisKelamin,
            tanggalLahir: member.tanggalLahir,
            hubunganKk: member.hubunganKk,
            noHp: member.noHp.trim() || undefined,
            createAccount: member.createAccount,
            ...(member.createAccount
              ? {
                  email: member.email.trim(),
                  password: member.password,
                }
              : {}),
          })),
        }),
      });

      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
      };

      if (!response.ok || !json.ok) {
        setErrorMessage(
          json.error ?? "Pendaftaran gagal dikirim. Periksa kembali isian Anda."
        );
        return;
      }

      router.push(
        `/status-pendaftaran?noKk=${encodeURIComponent(noKk.trim())}&registered=1`
      );
    } catch {
      setErrorMessage("Gagal terhubung ke server. Coba beberapa saat lagi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-background px-4 pt-5 pb-24">
      <div className="mb-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/masuk">
            <ArrowLeft data-icon="inline-start" />
            <span>Kembali ke Masuk</span>
          </Link>
        </Button>
      </div>

      <header className="mb-4 flex flex-col gap-2.5">
        <DesaAppsLogo size={32} />
        <div className="flex flex-col gap-1">
          <h1 className="text-base font-bold tracking-tight">
            Daftar Kartu Keluarga Baru
          </h1>
          <p className="text-xs text-muted-foreground">
            Pendaftaran diperiksa Ketua RT dan Ketua RW sebelum aktif.
          </p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Card className="gap-4 py-4">
          <CardHeader className="px-4">
            <CardTitle className="text-sm">
              1. Data Kartu Keluarga
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4">
            <FieldGroup className="gap-3.5">
              <Field>
                <FieldLabel htmlFor="noKk">Nomor KK (16 angka)</FieldLabel>
                <Input
                  id="noKk"
                  name="noKk"
                  inputMode="numeric"
                  maxLength={16}
                  required
                  value={noKk}
                  onChange={(event) =>
                    setNoKk(event.target.value.replace(/\D/g, "").slice(0, 16))
                  }
                  placeholder="Contoh: 3201010101010001"
                />
              </Field>

              <Field data-disabled={isLoadingRts || rts.length === 0}>
                <FieldLabel htmlFor="rtId">Wilayah RT</FieldLabel>
                <Select
                  value={rtId || undefined}
                  onValueChange={setRtId}
                  disabled={isLoadingRts || rts.length === 0}
                >
                  <SelectTrigger id="rtId" className="w-full">
                    <SelectValue
                      placeholder={
                        isLoadingRts
                          ? "Memuat daftar RT..."
                          : "Pilih wilayah RT"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {rts.map((rt) => (
                        <SelectItem key={rt.id} value={rt.id}>
                          RT {String(rt.nomor_rt).padStart(2, "0")}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="alamatLengkap">
                  Alamat Lengkap Rumah
                </FieldLabel>
                <Textarea
                  id="alamatLengkap"
                  name="alamatLengkap"
                  rows={3}
                  required
                  value={alamatLengkap}
                  onChange={(event) => setAlamatLengkap(event.target.value)}
                  placeholder="Contoh: Jl. Melati No. 12, Blok B"
                />
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              2. Data Penduduk &amp; Akun Keluarga
            </h2>
            <span className="text-xs font-semibold text-muted-foreground">
              {members.length} orang
            </span>
          </div>

          {members.map((member, index) => (
            <Card key={index} className="gap-4 py-4">
              <CardHeader className="flex-row items-center justify-between border-b px-4 pb-3">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-sm">
                    Anggota {index + 1}
                  </CardTitle>
                  {index === 0 && (
                    <Badge variant="info">Pendaftar Utama</Badge>
                  )}
                </div>
                {members.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => removeMember(index)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 data-icon="inline-start" />
                    <span>Hapus</span>
                  </Button>
                )}
              </CardHeader>

              <CardContent className="px-4">
                <MemberFields
                  idPrefix={`daftar-member-${index}`}
                  value={member}
                  onChange={(patch) => updateMember(index, patch)}
                  allowAccountToggle={index > 0}
                />
              </CardContent>
            </Card>
          ))}

          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={addMember}
            className="w-full"
          >
            <Plus data-icon="inline-start" />
            <span>Tambah Anggota Keluarga Lain</span>
          </Button>
        </div>

        <label
          htmlFor="privacyConsent"
          className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground"
        >
          <input
            id="privacyConsent"
            type="checkbox"
            checked={privacyAccepted}
            onChange={(event) => setPrivacyAccepted(event.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span>
            Saya menyetujui data kependudukan keluarga saya dikelola secara
            aman oleh pengurus RW untuk keperluan layanan warga Desa Apps.
          </span>
        </label>

        {errorMessage && (
          <Alert variant="destructive">
            <XCircle />
            <AlertDescription className="text-xs">
              {errorMessage}
            </AlertDescription>
          </Alert>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting || !privacyAccepted}
          className="w-full"
        >
          {isSubmitting && <Spinner data-icon="inline-start" />}
          <span>
            {isSubmitting ? "Mengirim Pendaftaran..." : "Kirim Pendaftaran KK"}
          </span>
        </Button>
      </form>
    </main>
  );
}
