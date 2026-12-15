import type { Role } from "@prisma/client";
import { z } from "zod";

export const SIRENE_MANAGER_ROLES: Role[] = [
  "RW",
  "RT",
  "SEKRETARIS",
  "BENDAHARA",
];

export function isSireneManager(role: Role): boolean {
  return SIRENE_MANAGER_ROLES.includes(role);
}

export const registerSireneDeviceSchema = z
  .object({
    source: z.enum(["cloud", "oauth"]).default("cloud"),
    pendingToken: z.string().trim().optional(),
    rtId: z.string().trim().min(1, "Pilih wilayah RT tujuan."),
    kkId: z
      .string()
      .trim()
      .min(1, "Pilih keluarga (KK) lokasi pemasangan sirine."),
    deviceId: z
      .string()
      .trim()
      .min(3, "ID perangkat Smart Breaker tidak valid.")
      .max(120, "ID perangkat maksimal 120 karakter."),
    deviceName: z
      .string()
      .trim()
      .min(2, "Nama perangkat minimal 2 karakter.")
      .max(100, "Nama perangkat maksimal 100 karakter."),
  })
  .superRefine((data, ctx) => {
    if (
      data.source === "oauth" &&
      (!data.pendingToken || data.pendingToken.length < 10)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Token sesi OAuth Tuya tidak valid atau sudah kedaluwarsa.",
        path: ["pendingToken"],
      });
    }
  });

export const testSireneDeviceSchema = z.object({
  turnOn: z.boolean(),
});

export const toggleMySireneDeviceSchema = z.object({
  deviceId: z.string().trim().min(1, "Perangkat sirine tidak valid."),
  turnOn: z.boolean(),
});

export const deactivateSireneSchema = z
  .object({
    rtId: z.string().trim().min(1).optional(),
  })
  .optional();

export type RegisterSireneDeviceInput = z.infer<
  typeof registerSireneDeviceSchema
>;
