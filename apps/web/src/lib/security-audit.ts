import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface SecurityAuditInput {
  actorId?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  ipAddress?: string | null;
  metadata?: Prisma.InputJsonValue;
}

/**
 * Mengambil alamat IP klien dari header proxy secara aman.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first;
    }
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Mencatat aktivitas keamanan/sensitif secara non-blocking agar tidak mengganggu alur utama.
 */
export function recordSecurityAudit(input: SecurityAuditInput): void {
  void prisma.securityAuditLog
    .create({
      data: {
        actor_id: input.actorId ?? null,
        action: input.action,
        target_type: input.targetType ?? null,
        target_id: input.targetId ?? null,
        ip_address: input.ipAddress ?? null,
        ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
      },
    })
    .catch((error) => {
      console.error("[SecurityAudit] Gagal mencatat log audit:", error);
    });
}
