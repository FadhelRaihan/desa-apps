"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { PengaduanTarget } from "@prisma/client";
import { Plus, Send } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

interface PengaduanCreateSheetProps {
  defaultOpen?: boolean;
}

export function PengaduanCreateSheet({
  defaultOpen = false,
}: PengaduanCreateSheetProps) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [target, setTarget] = useState<PengaduanTarget>("RT");
  const [judul, setJudul] = useState("");
  const [isi, setIsi] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [errorMessage, setErrorMessage] = useAutoDismissFeedback<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) {
      return;
    }
    if (!nextOpen) {
      setErrorMessage(null);
    }
    setOpen(nextOpen);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (judul.trim().length < 5) {
      setErrorMessage("Judul pengaduan minimal 5 karakter.");
      return;
    }
    if (isi.trim().length < 10) {
      setErrorMessage("Isi pengaduan minimal 10 karakter.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/pengaduan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target,
          judul: judul.trim(),
          isi: isi.trim(),
          isAnonymous,
        }),
      });
      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
        data?: { id: string };
      };

      if (!response.ok || !json.ok || !json.data) {
        setErrorMessage(json.error ?? "Gagal mengirim pengaduan.");
        return;
      }

      setJudul("");
      setIsi("");
      setIsAnonymous(false);
      setOpen(false);
      router.push(`/pengaduan/${json.data.id}`);
      router.refresh();
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button size="sm">
          <Plus />
          Lapor
        </Button>
      </SheetTrigger>

      <SheetContent
        side="bottom"
        className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle>Buat Pengaduan</SheetTitle>
          <SheetDescription>
            Sampaikan keluhan atau masukan ke Ketua RT atau Ketua RW.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 px-4 pb-6">
          {errorMessage && (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}

          <FieldGroup className="gap-3.5">
            <Field>
              <FieldLabel htmlFor="pengaduan-target">Tujuan Laporan</FieldLabel>
              <Select
                value={target}
                onValueChange={(val) => setTarget(val as PengaduanTarget)}
              >
                <SelectTrigger id="pengaduan-target" className="min-h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectGroup>
                    <SelectItem value="RT">Ketua RT Wilayah Saya</SelectItem>
                    <SelectItem value="RW">Ketua RW</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel htmlFor="pengaduan-judul">Judul</FieldLabel>
              <Input
                id="pengaduan-judul"
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                maxLength={150}
                placeholder="Contoh: Lampu jalan gang 3 mati"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="pengaduan-isi">Detail Pengaduan</FieldLabel>
              <Textarea
                id="pengaduan-isi"
                rows={4}
                value={isi}
                onChange={(e) => setIsi(e.target.value)}
                maxLength={3000}
                placeholder="Jelaskan lokasi dan kronologi atau masalah yang terjadi..."
              />
            </Field>

            <div className="flex items-center justify-between rounded-lg border border-border px-3.5 py-3">
              <div className="flex flex-col gap-0.5 pr-2">
                <span className="text-sm font-medium">Kirim Secara Anonim</span>
                <span className="text-xs text-muted-foreground">
                  Identitas Anda disembunyikan dari penerima, namun tercatat untuk audit RW.
                </span>
              </div>
              <Switch
                checked={isAnonymous}
                onCheckedChange={setIsAnonymous}
                aria-label="Kirim pengaduan secara anonim"
              />
            </div>
          </FieldGroup>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="min-h-12 w-full"
          >
            {isSubmitting ? (
              <>
                <Spinner data-icon="inline-start" />
                Mengirim Laporan...
              </>
            ) : (
              <>
                <Send />
                Kirim Pengaduan
              </>
            )}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
