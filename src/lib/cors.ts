import { NextResponse } from "next/server";

const ALLOWED_ORIGINS = (process.env.CORS_ALLOWED_ORIGINS || "*")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

export function getCorsHeaders(origin?: string | null): Record<string, string> {
  const allowOrigin =
    ALLOWED_ORIGINS.includes("*")
      ? "*"
      : origin && ALLOWED_ORIGINS.includes(origin)
        ? origin
        : ALLOWED_ORIGINS[0] || "*";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Tenant-Id, X-Requested-With",
    "Access-Control-Max-Age": "86400",
  };
}

export function corsOptionsResponse(req: Request): NextResponse {
  const origin = req.headers.get("origin");
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(origin),
  });
}

export function storeJson<T>(
  data: T,
  options?: {
    status?: number;
    meta?: Record<string, unknown>;
    origin?: string | null;
  }
): NextResponse {
  const body: Record<string, unknown> = {
    success: true,
    data,
  };
  if (options?.meta) {
    body.meta = options.meta;
  }
  return NextResponse.json(body, {
    status: options?.status ?? 200,
    headers: getCorsHeaders(options?.origin),
  });
}

export function storeError(
  code: string,
  message: string,
  status: number = 400,
  options?: {
    details?: unknown;
    origin?: string | null;
  }
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        ...(options?.details !== undefined ? { details: options.details } : {}),
      },
    },
    {
      status,
      headers: getCorsHeaders(options?.origin),
    }
  );
}
