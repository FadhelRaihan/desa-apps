import type { HubunganKK, JenisKelamin } from "@prisma/client";

export function formatDateId(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return "-";
  }
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function toDateInputValue(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return "";
  }
  return isoDate.slice(0, 10);
}

export function formatGender(jenisKelamin: JenisKelamin | null | undefined): string {
  if (jenisKelamin === "LAKI_LAKI") {
    return "Laki-laki";
  }
  if (jenisKelamin === "PEREMPUAN") {
    return "Perempuan";
  }
  return "-";
}

export function formatHubungan(hubunganKk: HubunganKK): string {
  return hubunganKk === "KEPALA_KELUARGA" ? "Kepala KK" : "Anggota";
}
