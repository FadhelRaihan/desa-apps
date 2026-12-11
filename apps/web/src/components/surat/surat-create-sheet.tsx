"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Send } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import type { JenisSuratOption } from "@/services/surat.service";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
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
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

interface SuratCreateSheetProps {
  jenisSuratList: JenisSuratOption[];
  defaultOpen?: boolean;
}

export function SuratCreateSheet({
  jenisSuratList,
  defaultOpen = false,
}: SuratCreateSheetProps) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [jenisSuratId, setJenisSuratId] = useState<string>(
    jenisSuratList[0]?.id ?? ""
  );
  const [keperluan, setKeperluan] = useState("");
  const [errorMessage, setErrorMessage] = useAutoDismissFeedback<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedJenis = jenisSuratList.find((item) => item.id === jenisSuratId);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) {
      return;
    }
    if (!nextOpen) {
      setErrorMessage(null);
    }
    setOpen(nextOpen);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!jenisSuratId) {
      setErrorMessage("Pilih jenis surat terlebih dahulu.");
      return;
    }

    const trimmedKeperluan = keperluan.trim();
    if (trimmedKeperluan.length < 10) {
      setErrorMessage("Jelaskan keperluan surat minimal 10 karakter.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/surat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jenisSuratId,
          keperluan: trimmedKeperluan,
        }),
      });

      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setErrorMessage(
          payload.error || "Gagal mengirimkan pengajuan surat."
        );
        return;
      }

      setKeperluan("");
      setErrorMessage(null);
      setOpen(false);
      router.push(`/surat/${payload.data.id}`);
      router.refresh();
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server. Coba beberapa saat lagi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button size="sm">
          <Plus />
          Ajukan
        </Button>
      </SheetTrigger>

      <SheetContent
        side="bottom"
        className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle>Ajukan Surat</SheetTitle>
          <SheetDescription>
            Pilih jenis surat dan jelaskan keperluannya.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 px-4 pb-6">
          {errorMessage && (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="sheet-jenis-surat">Jenis Surat</FieldLabel>
              <Select
                value={jenisSuratId}
                onValueChange={setJenisSuratId}
                disabled={jenisSuratList.length === 0}
              >
                <SelectTrigger id="sheet-jenis-surat" className="min-h-11 w-full">
                  <SelectValue placeholder="Pilih jenis surat" />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectGroup>
                    {jenisSuratList.map((jenis) => (
                      <SelectItem key={jenis.id} value={jenis.id}>
                        {jenis.nama}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {jenisSuratList.length === 0 ? (
                <FieldDescription>Belum ada jenis surat aktif.</FieldDescription>
              ) : (
                selectedJenis && (
                  <FieldDescription>{selectedJenis.deskripsi}</FieldDescription>
                )
              )}
            </Field>

            <Field>
              <FieldLabel htmlFor="sheet-keperluan">
                Keperluan / Keterangan
              </FieldLabel>
              <Textarea
                id="sheet-keperluan"
                rows={4}
                maxLength={500}
                value={keperluan}
                onChange={(e) => setKeperluan(e.target.value)}
                placeholder="Contoh: Persyaratan pembuatan rekening bank atau melamar pekerjaan."
              />
              <FieldDescription>
                Minimal 10 karakter ({keperluan.trim().length}/500).
              </FieldDescription>
            </Field>
          </FieldGroup>

          <Button
            type="submit"
            disabled={isSubmitting || jenisSuratList.length === 0}
            className="min-h-12 w-full"
          >
            {isSubmitting ? (
              <>
                <Spinner data-icon="inline-start" />
                Mengirim Pengajuan...
              </>
            ) : (
              <>
                <Send />
                Kirim Pengajuan Surat
              </>
            )}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
