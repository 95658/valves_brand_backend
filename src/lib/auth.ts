import { AdminRole } from "@prisma/client";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const ADMIN_SESSION_COOKIE = "valves_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AdminSessionPayload {
  id: string;
  tenantId: string;
  tenantSlug: string;
  name: string;
  email: string;
  role: AdminRole;
  exp: number;
}

function getSessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.NEXTAUTH_SECRET;
  if (secret && secret.length >= 16) {
    return secret;
  }
  // Shared deterministic fallback across Edge (middleware) and Node.js route runtimes
  // when ADMIN_SESSION_SECRET is not configured in local/preview environments.
  return "valves-cloud-local-session-secret-change-in-prod";
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signAdminSession(
  user: Omit<AdminSessionPayload, "exp">,
  ttlSeconds: number = SESSION_TTL_SECONDS
): Promise<string> {
  const payload: AdminSessionPayload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encodedPayload = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await importHmacKey(getSessionSecret());
  const sigBuffer = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(encodedPayload));
  const encodedSig = toBase64Url(new Uint8Array(sigBuffer));
  return `${encodedPayload}.${encodedSig}`;
}

export async function verifyAdminSessionToken(
  token: string | undefined | null
): Promise<AdminSessionPayload | null> {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, encodedSig] = parts;
  if (!encodedPayload || !encodedSig) return null;

  try {
    const key = await importHmacKey(getSessionSecret());
    const sigBytes = fromBase64Url(encodedSig);
    const sigCopy = new Uint8Array(sigBytes.length);
    sigCopy.set(sigBytes);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigCopy,
      new TextEncoder().encode(encodedPayload)
    );
    if (!valid) return null;

    const payloadJson = new TextDecoder().decode(fromBase64Url(encodedPayload));
    const parsed = JSON.parse(payloadJson) as AdminSessionPayload;

    if (
      !parsed.id ||
      !parsed.tenantId ||
      !parsed.email ||
      !parsed.role ||
      !Object.values(AdminRole).includes(parsed.role) ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(raw);
}

export async function requireAdminSession(
  allowedRoles?: AdminRole[],
  options?: { tenantId?: string }
): Promise<
  | { session: AdminSessionPayload; error?: never }
  | { session?: never; error: NextResponse }
> {
  const session = await getAdminSession();
  if (!session) {
    return {
      error: NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(session.role)) {
    return {
      error: NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Insufficient role permissions" } },
        { status: 403 }
      ),
    };
  }

  if (
    options?.tenantId &&
    session.role !== AdminRole.SUPER_ADMIN &&
    session.tenantId !== options.tenantId
  ) {
    return {
      error: NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Cross-tenant access denied" } },
        { status: 403 }
      ),
    };
  }

  return { session };
}
