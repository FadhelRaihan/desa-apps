import { z } from "zod";
import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";

const subscribeSchema = z.object({
  endpoint: z.string().url("Endpoint langganan notifikasi tidak valid."),
  keys: z.object({
    p256dh: z.string().min(1, "Kunci p256dh wajib diisi."),
    auth: z.string().min(1, "Kunci auth wajib diisi."),
  }),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().url("Endpoint langganan notifikasi tidak valid."),
});

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await request.json();
    const parsed = subscribeSchema.parse(body);

    const subscription = await prisma.pushSubscription.upsert({
      where: { endpoint: parsed.endpoint },
      create: {
        user_id: actor.id,
        endpoint: parsed.endpoint,
        p256dh: parsed.keys.p256dh,
        auth: parsed.keys.auth,
      },
      update: {
        user_id: actor.id,
        p256dh: parsed.keys.p256dh,
        auth: parsed.keys.auth,
      },
      select: {
        id: true,
        endpoint: true,
      },
    });

    return jsonSuccess(subscription, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await request.json();
    const parsed = unsubscribeSchema.parse(body);

    await prisma.pushSubscription.deleteMany({
      where: {
        user_id: actor.id,
        endpoint: parsed.endpoint,
      },
    });

    return jsonSuccess({ unsubscribed: true });
  } catch (error) {
    return handleApiError(error);
  }
}
