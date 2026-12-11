"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { JenisTransaksi } from "@prisma/client";
import { ExternalLink, FileText, FileUp, Paperclip, Pencil, Plus, Trash2, Wallet, X } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import {
  formatNominalInput,
  formatRupiah,
  getNamaBulan,
  NAMA_BULAN,
  parseNominalInput,
} from "@/lib/format-keuangan";
import { formatDateId, toDateInputValue } from "@/lib/format-warga";
import type {
  LaporanKeuanganResponseDto,
  TransaksiKasDto,
} from "@/services/keuangan.service";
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
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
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
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_ATTACHMENT_EXTS = new Set(["pdf", "jpg", "jpeg", "png"]);
const ALLOWED_ATTACHMENT_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
]);

function validateClientAttachment(file: File): string | null {
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return "Ukuran berkas maksimal 10MB.";
  }
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  const mime = file.type.toLowerCase().trim();
  if (
    !ALLOWED_ATTACHMENT_EXTS.has(ext) &&
    !ALLOWED_ATTACHMENT_MIMES.has(mime)
  ) {
    return "Format berkas harus PDF, JPG, atau PNG.";
  }
  return null;
}

interface KeuanganCatatClientProps {
  initialData: LaporanKeuanganResponseDto;
  yearOptions: number[];
}

function defaultDateForPeriod(bulan: number, tahun: number): string {
  const now = new Date();
  if (now.getMonth() + 1 === bulan && now.getFullYear() === tahun) {
    return toDateInputValue(now.toISOString());
  }
  return `${tahun}-${String(bulan).padStart(2, "0")}-01`;
}

export function KeuanganCatatClient({
  initialData,
  yearOptions,
}: KeuanganCatatClientProps) {
  const router = useRouter();
  const [data, setData] = useState<LaporanKeuanganResponseDto>(initialData);
  const [isLoadingPeriod, setIsLoadingPeriod] = useState(false);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>();

  // Transaction sheet state
  const [txSheetOpen, setTxSheetOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransaksiKasDto | null>(null);
  const [jenis, setJenis] = useState<JenisTransaksi>("PEMASUKAN");
  const [keterangan, setKeterangan] = useState("");
  const [nominal, setNominal] = useState("");
  const [tanggal, setTanggal] = useState(
    defaultDateForPeriod(initialData.bulan, initialData.tahun)
  );
  const [txFile, setTxFile] = useState<File | null>(null);
  const [removeTxLampiran, setRemoveTxLampiran] = useState(false);
  const [confirmDeleteTx, setConfirmDeleteTx] = useState(false);
  const [txError, setTxError] = useAutoDismissFeedback<string>();
  const [isBusy, setIsBusy] = useState(false);

  // Lampiran bulanan sheet state
  const [pdfSheetOpen, setPdfSheetOpen] = useState(false);
  const [pdfJudul, setPdfJudul] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfError, setPdfError] = useAutoDismissFeedback<string>();

  async function loadPeriod(bulan: number, tahun: number) {
    setIsLoadingPeriod(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/keuangan?bulan=${bulan}&tahun=${tahun}`);
      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
        data?: LaporanKeuanganResponseDto;
      };
      if (!response.ok || !json.ok || !json.data) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal memuat data periode.",
        });
        return;
      }
      setData(json.data);
      router.refresh();
    } catch {
      setFeedback({
        type: "destructive",
        message: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setIsLoadingPeriod(false);
    }
  }

  function openCreateTxSheet() {
    setEditingTx(null);
    setJenis("PEMASUKAN");
    setKeterangan("");
    setNominal("");
    setTanggal(defaultDateForPeriod(data.bulan, data.tahun));
    setTxFile(null);
    setRemoveTxLampiran(false);
    setConfirmDeleteTx(false);
    setTxError(null);
    setTxSheetOpen(true);
  }

  function openEditTxSheet(item: TransaksiKasDto) {
    setEditingTx(item);
    setJenis(item.jenis);
    setKeterangan(item.keterangan);
    setNominal(formatNominalInput(String(item.nominal)));
    setTanggal(toDateInputValue(item.tanggal));
    setTxFile(null);
    setRemoveTxLampiran(false);
    setConfirmDeleteTx(false);
    setTxError(null);
    setTxSheetOpen(true);
  }

  function openPdfSheet() {
    setPdfJudul(
      data.lampiran?.judul ??
        `Laporan Keuangan ${getNamaBulan(data.bulan)} ${data.tahun}`
    );
    setPdfFile(null);
    setPdfError(null);
    setPdfSheetOpen(true);
  }

  async function handleTxSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTxError(null);

    const parsedNominal = parseNominalInput(nominal);
    if (!Number.isInteger(parsedNominal) || parsedNominal <= 0) {
      setTxError("Nominal harus berupa angka bulat lebih dari 0.");
      return;
    }

    if (keterangan.trim().length < 3) {
      setTxError("Keterangan minimal 3 karakter.");
      return;
    }

    setIsBusy(true);
    try {
      const url = editingTx
        ? `/api/keuangan/transaksi/${editingTx.id}`
        : "/api/keuangan/transaksi";
      const method = editingTx ? "PATCH" : "POST";

      const formData = new FormData();
      formData.append("jenis", jenis);
      formData.append("keterangan", keterangan.trim());
      formData.append("nominal", String(parsedNominal));
      formData.append("tanggal", tanggal);
      if (txFile) {
        formData.append("file", txFile);
      } else if (removeTxLampiran) {
        formData.append("removeLampiran", "true");
      }

      const response = await fetch(url, {
        method,
        body: formData,
      });
      const json = (await response.json()) as { ok: boolean; error?: string };

      if (!response.ok || !json.ok) {
        setTxError(json.error ?? "Gagal menyimpan transaksi kas.");
        return;
      }

      const [yearStr, monthStr] = tanggal.split("-");
      setTxSheetOpen(false);
      await loadPeriod(Number(monthStr), Number(yearStr));
      setFeedback({
        type: "success",
        message: editingTx
          ? "Transaksi kas berhasil diperbarui."
          : "Transaksi kas berhasil dicatat.",
      });
    } catch {
      setTxError("Tidak dapat terhubung ke server.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleDeleteTx() {
    if (!editingTx) {
      return;
    }
    if (!confirmDeleteTx) {
      setConfirmDeleteTx(true);
      return;
    }

    setIsBusy(true);
    setTxError(null);
    try {
      const response = await fetch(`/api/keuangan/transaksi/${editingTx.id}`, {
        method: "DELETE",
      });
      const json = (await response.json()) as { ok: boolean; error?: string };

      if (!response.ok || !json.ok) {
        setTxError(json.error ?? "Gagal menghapus transaksi.");
        return;
      }

      setTxSheetOpen(false);
      await loadPeriod(data.bulan, data.tahun);
      setFeedback({
        type: "success",
        message: "Transaksi kas berhasil dihapus.",
      });
    } catch {
      setTxError("Tidak dapat terhubung ke server.");
    } finally {
      setIsBusy(false);
    }
  }

  function handleTxFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setTxError(null);
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setTxFile(null);
      return;
    }
    const validationError = validateClientAttachment(file);
    if (validationError) {
      setTxFile(null);
      setTxError(validationError);
      return;
    }
    setTxFile(file);
    setRemoveTxLampiran(false);
  }

  function handlePdfFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setPdfError(null);
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setPdfFile(null);
      return;
    }
    const validationError = validateClientAttachment(file);
    if (validationError) {
      setPdfFile(null);
      setPdfError(validationError);
      return;
    }
    setPdfFile(file);
  }

  async function handlePdfSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPdfError(null);

    if (!pdfFile) {
      setPdfError("Pilih berkas PDF, JPG, atau PNG terlebih dahulu.");
      return;
    }

    setIsBusy(true);
    try {
      const formData = new FormData();
      formData.append("bulan", String(data.bulan));
      formData.append("tahun", String(data.tahun));
      if (pdfJudul.trim().length >= 3) {
        formData.append("judul", pdfJudul.trim());
      }
      formData.append("file", pdfFile);

      const response = await fetch("/api/keuangan/lampiran", {
        method: "POST",
        body: formData,
      });
      const json = (await response.json()) as { ok: boolean; error?: string };

      if (!response.ok || !json.ok) {
        setPdfError(json.error ?? "Gagal mengunggah lampiran keuangan.");
        return;
      }

      setPdfSheetOpen(false);
      await loadPeriod(data.bulan, data.tahun);
      setFeedback({
        type: "success",
        message: "Lampiran resmi bulanan berhasil diperbarui.",
      });
    } catch {
      setPdfError("Tidak dapat terhubung ke server.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {feedback && (
        <Alert variant={feedback.type}>
          <AlertDescription>{feedback.message}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <Select
          value={String(data.bulan)}
          onValueChange={(val) => loadPeriod(Number(val), data.tahun)}
        >
          <SelectTrigger className="min-h-10 w-full" aria-label="Pilih bulan">
            <SelectValue placeholder="Bulan" />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectGroup>
              {NAMA_BULAN.map((nama, idx) => (
                <SelectItem key={nama} value={String(idx + 1)}>
                  {nama}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>

        <Select
          value={String(data.tahun)}
          onValueChange={(val) => loadPeriod(data.bulan, Number(val))}
        >
          <SelectTrigger className="min-h-10 w-full" aria-label="Pilih tahun">
            <SelectValue placeholder="Tahun" />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectGroup>
              {yearOptions.map((year) => (
                <SelectItem key={year} value={String(year)}>
                  {year}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Button
          type="button"
          onClick={openCreateTxSheet}
          className="min-h-11 min-w-0 w-full"
        >
          <Plus data-icon="inline-start" />
          <span className="truncate">Catat Kas</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={openPdfSheet}
          className="min-h-11 min-w-0 w-full"
        >
          <FileUp data-icon="inline-start" />
          <span className="truncate">Lampiran Rekap</span>
        </Button>
      </div>

      <Card className="py-3">
        <CardHeader className="gap-1 px-4">
          <CardDescription>
            Ringkasan {getNamaBulan(data.bulan)} {data.tahun}
          </CardDescription>
          <CardTitle className="text-base font-bold">
            Saldo: {formatRupiah(data.summary.saldoAkhir)}
          </CardTitle>
          {data.lampiran && (
            <CardDescription className="text-xs">
              Lampiran rekap bulanan tersedia untuk periode ini.
            </CardDescription>
          )}
        </CardHeader>
      </Card>

      {isLoadingPeriod ? (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
          <Spinner />
          <span>Memuat daftar transaksi...</span>
        </div>
      ) : data.transaksi.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Wallet />
            </EmptyMedia>
            <EmptyTitle>Belum ada transaksi kas</EmptyTitle>
            <EmptyDescription>
              Ketuk tombol Catat Kas untuk menambahkan pemasukan atau pengeluaran RW.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-2">
          {data.transaksi.map((item) => {
            const isMasuk = item.jenis === "PEMASUKAN";
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openEditTxSheet(item)}
                className="w-full text-left"
              >
                <Card className="py-3 transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.99]">
                  <CardContent className="flex items-center justify-between gap-2.5 px-3.5">
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-sm font-medium">
                        {item.keterangan}
                      </span>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{formatDateId(item.tanggal)}</span>
                        {item.lampiran_url && (
                          <span className="inline-flex items-center gap-1 text-primary">
                            <Paperclip className="size-3" />
                            <span>Bukti</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge variant={isMasuk ? "success" : "danger"}>
                        {isMasuk ? "+" : "-"}
                        {formatRupiah(item.nominal)}
                      </Badge>
                      <Pencil className="size-3.5 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              </button>
            );
          })}
        </div>
      )}

      {/* Sheet Catat / Edit Transaksi */}
      <Sheet
        open={txSheetOpen}
        onOpenChange={(open) => {
          if (!open && isBusy) return;
          setTxSheetOpen(open);
        }}
      >
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
        >
          <SheetHeader>
            <SheetTitle>
              {editingTx ? "Edit Transaksi Kas" : "Catat Transaksi Kas"}
            </SheetTitle>
            <SheetDescription>
              Periode laporan mengikuti tanggal transaksi yang dipilih.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleTxSubmit}
            className="flex flex-col gap-4 px-4 pb-6"
          >
            {txError && (
              <Alert variant="destructive">
                <AlertDescription>{txError}</AlertDescription>
              </Alert>
            )}

            <FieldGroup className="gap-3.5">
              <Field>
                <FieldLabel htmlFor="tx-jenis">Jenis Transaksi</FieldLabel>
                <Select
                  value={jenis}
                  onValueChange={(val) => setJenis(val as JenisTransaksi)}
                >
                  <SelectTrigger id="tx-jenis" className="min-h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectGroup>
                      <SelectItem value="PEMASUKAN">Pemasukan (+)</SelectItem>
                      <SelectItem value="PENGELUARAN">
                        Pengeluaran (-)
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="tx-keterangan">
                  Keterangan Pos / Kegiatan
                </FieldLabel>
                <Input
                  id="tx-keterangan"
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  maxLength={200}
                  placeholder="Contoh: Iuran kebersihan bulanan warga"
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel htmlFor="tx-nominal">Nominal (Rp)</FieldLabel>
                  <Input
                    id="tx-nominal"
                    type="text"
                    inputMode="numeric"
                    value={nominal}
                    onChange={(e) =>
                      setNominal(formatNominalInput(e.target.value))
                    }
                    placeholder="150.000"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="tx-tanggal">Tanggal</FieldLabel>
                  <Input
                    id="tx-tanggal"
                    type="date"
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                  />
                </Field>
              </div>

              <Field>
                <FieldLabel htmlFor="tx-file">
                  Lampiran Bukti / Nota (Opsional)
                </FieldLabel>
                {editingTx?.lampiran_url && !removeTxLampiran && !txFile && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs">
                    <a
                      href={editingTx.lampiran_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-w-0 items-center gap-1.5 font-medium text-primary underline"
                    >
                      <FileText className="size-3.5 shrink-0" />
                      <span className="truncate">Lihat bukti tersimpan</span>
                      <ExternalLink className="size-3 shrink-0" />
                    </a>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setRemoveTxLampiran(true)}
                      className="h-7 px-2 text-destructive hover:text-destructive"
                    >
                      <X className="size-3.5" />
                      <span>Hapus</span>
                    </Button>
                  </div>
                )}
                <Input
                  id="tx-file"
                  type="file"
                  accept=".pdf,image/jpeg,image/png"
                  onChange={handleTxFileChange}
                  className="min-h-11 pt-2"
                />
                <FieldDescription>
                  {txFile
                    ? `Dipilih: ${txFile.name}`
                    : removeTxLampiran
                      ? "Lampiran lama akan dihapus saat disimpan."
                      : "Format PDF, JPG, atau PNG (maks. 10MB)."}
                </FieldDescription>
              </Field>
            </FieldGroup>

            <div className="flex flex-col gap-2">
              <Button
                type="submit"
                disabled={isBusy}
                className="min-h-12 w-full"
              >
                {isBusy ? (
                  <>
                    <Spinner data-icon="inline-start" />
                    Menyimpan...
                  </>
                ) : editingTx ? (
                  "Simpan Perubahan"
                ) : (
                  "Simpan Transaksi"
                )}
              </Button>

              {editingTx && (
                <Button
                  type="button"
                  variant={confirmDeleteTx ? "destructive" : "outline"}
                  disabled={isBusy}
                  onClick={handleDeleteTx}
                  className="min-h-11 w-full"
                >
                  <Trash2 />
                  {confirmDeleteTx
                    ? "Ketuk Lagi untuk Hapus"
                    : "Hapus Transaksi"}
                </Button>
              )}
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Sheet Upload PDF Resmi */}
      <Sheet
        open={pdfSheetOpen}
        onOpenChange={(open) => {
          if (!open && isBusy) return;
          setPdfSheetOpen(open);
        }}
      >
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
        >
          <SheetHeader>
            <SheetTitle>Lampiran Rekap Bulanan</SheetTitle>
            <SheetDescription>
              Periode {getNamaBulan(data.bulan)} {data.tahun} (PDF, JPG, atau PNG). Berkas baru akan menggantikan lampiran lama.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handlePdfSubmit}
            className="flex flex-col gap-4 px-4 pb-6"
          >
            {pdfError && (
              <Alert variant="destructive">
                <AlertDescription>{pdfError}</AlertDescription>
              </Alert>
            )}

            <FieldGroup className="gap-3.5">
              <Field>
                <FieldLabel htmlFor="pdf-judul">Judul Dokumen</FieldLabel>
                <Input
                  id="pdf-judul"
                  value={pdfJudul}
                  onChange={(e) => setPdfJudul(e.target.value)}
                  maxLength={150}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="pdf-file">Pilih Berkas (PDF / Gambar)</FieldLabel>
                <Input
                  id="pdf-file"
                  type="file"
                  accept=".pdf,image/jpeg,image/png"
                  onChange={handlePdfFileChange}
                  className="min-h-11 pt-2"
                />
                <FieldDescription>
                  {pdfFile
                    ? `Dipilih: ${pdfFile.name}`
                    : "Format PDF, JPG, atau PNG, ukuran maksimal 10MB."}
                </FieldDescription>
              </Field>
            </FieldGroup>

            <Button
              type="submit"
              disabled={isBusy || !pdfFile}
              className="min-h-12 w-full"
            >
              {isBusy ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Mengunggah...
                </>
              ) : (
                <>
                  <FileUp />
                  Unggah Lampiran
                </>
              )}
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
