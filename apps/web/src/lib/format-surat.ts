import type { SuratStatus } from "@prisma/client";

export type SuratBadgeVariant = "warning" | "info" | "success" | "danger";

export function formatSuratStatus(status: SuratStatus): {
  label: string;
  variant: SuratBadgeVariant;
} {
  switch (status) {
    case "PENDING_RT":
      return { label: "Menunggu RT", variant: "warning" };
    case "APPROVED_RT":
      return { label: "Disetujui RT", variant: "info" };
    case "APPROVED_RW":
      return { label: "Diproses Sekretaris", variant: "info" };
    case "COMPLETED":
      return { label: "Selesai", variant: "success" };
    case "REJECTED":
      return { label: "Ditolak", variant: "danger" };
  }
}

export function formatDateTimeId(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return "-";
  }
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  const datePart = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
  const timePart = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(":", ".");
  return `${datePart}, ${timePart}`;
}
