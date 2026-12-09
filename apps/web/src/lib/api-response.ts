import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  readonly statusCode: number;
  readonly code?: string;

  constructor(statusCode: number, message: string, code?: string) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function jsonSuccess<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ ok: true, data }, { status });
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      { ok: false, error: error.message, code: error.code },
      { status: error.statusCode }
    );
  }

  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    return NextResponse.json(
      {
        ok: false,
        error: firstIssue?.message ?? "Data yang dikirimkan tidak valid.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return NextResponse.json(
        {
          ok: false,
          error: "Data sudah terdaftar sebelumnya.",
          code: "CONFLICT",
        },
        { status: 409 }
      );
    }

    if (error.code === "P2025") {
      return NextResponse.json(
        {
          ok: false,
          error: "Data yang diminta tidak ditemukan.",
          code: "NOT_FOUND",
        },
        { status: 404 }
      );
    }
  }

  console.error("[API] Unhandled error:", error);
  return NextResponse.json(
    {
      ok: false,
      error: "Terjadi gangguan pada server. Silakan coba lagi beberapa saat.",
      code: "INTERNAL_ERROR",
    },
    { status: 500 }
  );
}
