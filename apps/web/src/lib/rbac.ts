import type { Role } from "@prisma/client";
import type { Session } from "next-auth";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AppError } from "@/lib/api-response";

export interface SessionActor {
  id: string;
  role: Role;
  rtId: string;
  kkId: string;
  name?: string | null;
  email?: string | null;
}

/**
 * Safely retrieves the active session, returning null if missing or revoked in Redis.
 */
export async function getSafeSession(): Promise<Session | null> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export async function requireAuth(): Promise<SessionActor> {
  const session = await getSafeSession();
  if (!session?.user?.id) {
    throw new AppError(401, "Sesi Anda telah berakhir. Silakan masuk kembali.", "UNAUTHORIZED");
  }

  return {
    id: session.user.id,
    role: session.user.role,
    rtId: session.user.rtId,
    kkId: session.user.kkId,
    name: session.user.name,
    email: session.user.email,
  };
}

export async function requireRoles(allowedRoles: Role[]): Promise<SessionActor> {
  const actor = await requireAuth();
  if (!allowedRoles.includes(actor.role)) {
    throw new AppError(403, "Anda tidak memiliki izin untuk mengakses fitur ini.", "FORBIDDEN");
  }
  return actor;
}

export async function requirePageAuth(): Promise<SessionActor> {
  const session = await getSafeSession();
  if (!session?.user?.id) {
    redirect("/masuk");
  }

  return {
    id: session.user.id,
    role: session.user.role,
    rtId: session.user.rtId,
    kkId: session.user.kkId,
    name: session.user.name,
    email: session.user.email,
  };
}

export async function requirePageRoles(allowedRoles: Role[]): Promise<SessionActor> {
  const session = await getSafeSession();
  if (!session?.user?.id) {
    redirect("/masuk");
  }

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/forbidden");
  }

  return {
    id: session.user.id,
    role: session.user.role,
    rtId: session.user.rtId,
    kkId: session.user.kkId,
    name: session.user.name,
    email: session.user.email,
  };
}

export function canActForRt(
  actor: Pick<SessionActor, "role" | "rtId">,
  targetRtId: string
): boolean {
  if (actor.role === "RW") {
    return true;
  }
  return actor.role === "RT" && actor.rtId === targetRtId;
}
