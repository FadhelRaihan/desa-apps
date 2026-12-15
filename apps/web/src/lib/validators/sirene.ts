import { z } from "zod";

export const registerSireneDeviceSchema = z.object({
  pendingToken: z
    .string()
    .trim()
    .min(10, "Token sesi Tuya tidak valid atau sudah kedaluwarsa."),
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
});

export const deactivateSireneSchema = z
  .object({
    rtId: z.string().trim().min(1).optional(),
  })
  .optional();

export type RegisterSireneDeviceInput = z.infer<
  typeof registerSireneDeviceSchema
>;
