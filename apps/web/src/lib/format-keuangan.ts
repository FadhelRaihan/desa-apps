export const NAMA_BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export function formatRupiah(nominal: number): string {
  const formatted = new Intl.NumberFormat("id-ID").format(Math.abs(nominal));
  return nominal < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function getNamaBulan(bulan: number): string {
  return NAMA_BULAN[bulan - 1] ?? `Bulan ${bulan}`;
}

export function formatNominalInput(rawValue: string): string {
  const digitsOnly = rawValue.replace(/\D/g, "");
  if (!digitsOnly) {
    return "";
  }
  const normalized = digitsOnly.replace(/^0+(?=\d)/, "");
  if (!normalized || normalized === "0") {
    return digitsOnly.startsWith("0") ? "" : normalized;
  }
  return new Intl.NumberFormat("id-ID").format(Number(normalized));
}

export function parseNominalInput(formattedValue: string): number {
  const digitsOnly = formattedValue.replace(/\D/g, "");
  if (!digitsOnly) {
    return 0;
  }
  return Number(digitsOnly);
}
