"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, FileText, Wallet } from "lucide-react";
import { formatRupiah, NAMA_BULAN } from "@/lib/format-keuangan";
import { formatDateId } from "@/lib/format-warga";
import type { LaporanKeuanganResponseDto } from "@/services/keuangan.service";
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
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface KeuanganClientProps {
  initialData: LaporanKeuanganResponseDto;
  yearOptions: number[];
}

export function KeuanganClient({
  initialData,
  yearOptions,
}: KeuanganClientProps) {
  const [data, setData] = useState<LaporanKeuanganResponseDto>(initialData);
  const [filterTab, setFilterTab] = useState<"ALL" | "PEMASUKAN" | "PENGELUARAN">("ALL");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function loadPeriod(nextBulan: number, nextTahun: number) {
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const response = await fetch(
        `/api/keuangan?bulan=${nextBulan}&tahun=${nextTahun}`
      );
      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
        data?: LaporanKeuanganResponseDto;
      };
      if (!response.ok || !json.ok || !json.data) {
        setErrorMessage(json.error ?? "Gagal memuat laporan periode.");
        return;
      }
      setData(json.data);
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server.");
    } finally {
      setIsLoading(false);
    }
  }

  const filteredTransaksi = data.transaksi.filter((item) => {
    if (filterTab === "ALL") {
      return true;
    }
    return item.jenis === filterTab;
  });

  return (
    <div className="flex flex-col gap-4">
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

      {errorMessage && (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
          <Spinner />
          <span>Memuat data kas RW...</span>
        </div>
      ) : (
        <>
          <Card className="border-info-border bg-info py-3.5">
            <CardHeader className="gap-1 px-4">
              <CardDescription className="text-info-foreground/80">
                Saldo Akhir Periode Ini
              </CardDescription>
              <CardTitle className="text-base font-bold text-info-foreground">
                {formatRupiah(data.summary.saldoAkhir)}
              </CardTitle>
            </CardHeader>
          </Card>

          <div className="grid grid-cols-2 gap-2.5">
            <Card className="border-success-border bg-success py-3">
              <CardHeader className="gap-1 px-3.5">
                <div className="flex items-center gap-1.5 text-success-foreground">
                  <ArrowDownLeft className="size-3.5" />
                  <span className="text-xs font-medium">Pemasukan</span>
                </div>
                <CardTitle className="truncate text-sm font-bold text-success-foreground">
                  {formatRupiah(data.summary.totalPemasukan)}
                </CardTitle>
              </CardHeader>
            </Card>

            <Card className="border-danger-subtle-border bg-danger-subtle py-3">
              <CardHeader className="gap-1 px-3.5">
                <div className="flex items-center gap-1.5 text-danger-subtle-foreground">
                  <ArrowUpRight className="size-3.5" />
                  <span className="text-xs font-medium">Pengeluaran</span>
                </div>
                <CardTitle className="truncate text-sm font-bold text-danger-subtle-foreground">
                  {formatRupiah(data.summary.totalPengeluaran)}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          {data.lampiran && (
            <Button asChild variant="outline" className="min-h-11 w-full">
              <a
                href={data.lampiran.file_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <FileText />
                Lihat Lampiran Resmi (PDF)
              </a>
            </Button>
          )}

          <Tabs
            value={filterTab}
            onValueChange={(val) =>
              setFilterTab(val as "ALL" | "PEMASUKAN" | "PENGELUARAN")
            }
          >
            <TabsList className="w-full">
              <TabsTrigger value="ALL" className="flex-1">
                Semua ({data.transaksi.length})
              </TabsTrigger>
              <TabsTrigger value="PEMASUKAN" className="flex-1">
                Masuk
              </TabsTrigger>
              <TabsTrigger value="PENGELUARAN" className="flex-1">
                Keluar
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {filteredTransaksi.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Wallet />
                </EmptyMedia>
                <EmptyTitle>Belum ada rincian transaksi</EmptyTitle>
                <EmptyDescription>
                  Belum ada catatan transaksi kas RW pada periode ini.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="flex flex-col gap-2">
              {filteredTransaksi.map((item) => {
                const isMasuk = item.jenis === "PEMASUKAN";
                return (
                  <Card key={item.id} className="py-3">
                    <CardContent className="flex items-center justify-between gap-3 px-3.5">
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-sm font-medium">
                          {item.keterangan}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatDateId(item.tanggal)} ·{" "}
                          {isMasuk ? "Pemasukan" : "Pengeluaran"}
                        </span>
                      </div>
                      <Badge
                        variant={isMasuk ? "success" : "danger"}
                        className="shrink-0 font-semibold"
                      >
                        {isMasuk ? "+" : "-"}
                        {formatRupiah(item.nominal)}
                      </Badge>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
