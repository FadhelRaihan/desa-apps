import type { PengaduanStatus } from "@prisma/client";

export type PengaduanBadgeVariant = "warning" | "info" | "success" | "danger";

export function formatPengaduanStatus(status: PengaduanStatus): {
  label: string;
  variant: PengaduanBadgeVariant;
} {
  switch (status) {
    case "OPEN":
      return { label: "Baru", variant: "warning" };
    case "IN_PROGRESS":
      return { label: "Diproses", variant: "info" };
    case "RESOLVED":
      return { label: "Selesai", variant: "success" };
    case "DISMISSED":
      return { label: "Ditutup", variant: "danger" };
  }
}
