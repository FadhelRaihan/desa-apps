import type { Role } from "@prisma/client";
import { sendNotification, setVapidDetails } from "web-push";
import { prisma } from "@/lib/prisma";

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  requireInteraction?: boolean;
}

let vapidConfigured = false;

export function getVapidPublicKey(): string | null {
  const key = process.env.VAPID_PUBLIC_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function isWebPushConfigured(): boolean {
  return Boolean(
    process.env.VAPID_PUBLIC_KEY?.trim() &&
      process.env.VAPID_PRIVATE_KEY?.trim() &&
      process.env.VAPID_SUBJECT?.trim()
  );
}

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) {
    return true;
  }

  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim();

  if (!publicKey || !privateKey || !subject) {
    return false;
  }

  setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export async function sendPushToUsers(
  userIds: string[],
  payload: PushPayload
): Promise<void> {
  if (!ensureVapidConfigured()) {
    return;
  }

  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  if (uniqueIds.length === 0) {
    return;
  }

  const subscriptions = await prisma.pushSubscription.findMany({
    where: {
      user_id: {
        in: uniqueIds,
      },
    },
    select: {
      id: true,
      endpoint: true,
      p256dh: true,
      auth: true,
    },
  });

  if (subscriptions.length === 0) {
    return;
  }

  const serializedPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url ?? "/beranda",
    tag: payload.tag ?? "desa-apps-notif",
    requireInteraction: Boolean(payload.requireInteraction),
  });

  const expiredIds: string[] = [];

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          serializedPayload
        );
      } catch (error) {
        const statusCode = (error as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          expiredIds.push(sub.id);
        } else {
          console.error("[WebPush] Gagal mengirim notifikasi:", error);
        }
      }
    })
  );

  if (expiredIds.length > 0) {
    await prisma.pushSubscription.deleteMany({
      where: {
        id: { in: expiredIds },
      },
    });
  }
}

export async function sendPushToRoles(
  roles: Role[],
  payload: PushPayload,
  rtId?: string
): Promise<void> {
  if (roles.length === 0 || !isWebPushConfigured()) {
    return;
  }

  const users = await prisma.user.findMany({
    where: {
      role: { in: roles },
      is_active: true,
      status_anggota: "APPROVED",
      ...(rtId ? { rt_id: rtId } : {}),
    },
    select: { id: true },
  });

  if (users.length === 0) {
    return;
  }

  await sendPushToUsers(
    users.map((u) => u.id),
    payload
  );
}

export async function sendPushToRt(
  rtId: string,
  payload: PushPayload
): Promise<void> {
  if (!isWebPushConfigured()) {
    return;
  }

  const users = await prisma.user.findMany({
    where: {
      rt_id: rtId,
      is_active: true,
      status_anggota: "APPROVED",
    },
    select: { id: true },
  });

  if (users.length === 0) {
    return;
  }

  await sendPushToUsers(
    users.map((u) => u.id),
    payload
  );
}

export async function sendPushToAllActiveWarga(
  payload: PushPayload
): Promise<void> {
  if (!isWebPushConfigured()) {
    return;
  }

  const users = await prisma.user.findMany({
    where: {
      is_active: true,
      status_anggota: "APPROVED",
      kk: { status: "APPROVED" },
    },
    select: { id: true },
  });

  if (users.length === 0) {
    return;
  }

  await sendPushToUsers(
    users.map((u) => u.id),
    payload
  );
}

export function dispatchPushSafely(task: () => Promise<void>): void {
  void task().catch((error) => {
    console.error("[WebPush] Dispatch error:", error);
  });
}
