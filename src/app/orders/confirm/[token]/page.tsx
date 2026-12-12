"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";

export default function CodConfirmPage() {
  const params = useParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    orderNumber: string;
    status: string;
    codConfirmationStatus: string;
  } | null>(null);

  useEffect(() => {
    if (!params?.token) return;
    fetch(`/api/store/orders/confirm/${params.token}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success) {
          setResult(json.data);
        } else {
          setError(json?.error?.message || "Invalid or expired link");
        }
      })
      .catch(() => setError("Failed to verify confirmation link"))
      .finally(() => setLoading(false));
  }, [params?.token]);

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--ink-primary)] flex items-center justify-center p-6 font-mono">
      <div className="w-full max-w-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-8 text-center">
        {loading ? (
          <p className="text-xs uppercase tracking-widest text-[var(--ink-secondary)]">
            PROCESSING COD CONFIRMATION...
          </p>
        ) : error ? (
          <div className="space-y-4">
            <XCircle className="w-10 h-10 mx-auto text-[var(--status-danger)]" />
            <h1 className="font-heading font-extrabold text-lg uppercase">LINK EXPIRED OR INVALID</h1>
            <p className="text-xs text-[var(--ink-secondary)]">{error}</p>
          </div>
        ) : (
          <div className="space-y-4">
            <CheckCircle2 className="w-10 h-10 mx-auto text-[var(--status-success)]" />
            <h1 className="font-heading font-extrabold text-lg uppercase">
              {result?.codConfirmationStatus === "CONFIRMED"
                ? "ORDER DISPATCH CONFIRMED"
                : "ORDER CANCELLED"}
            </h1>
            <div className="inline-block px-3 py-1 bg-[var(--bg-secondary)] border border-[var(--border-hairline)] text-xs">
              #{result?.orderNumber} · {result?.status}
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              {result?.codConfirmationStatus === "CONFIRMED"
                ? "Thank you! Our Cairo fulfillment team is preparing your parcel."
                : "Your order has been cancelled and reserved items were released back to inventory."}
            </p>
            <Link
              href="/"
              className="inline-block mt-4 px-6 py-3 bg-[var(--ink-primary)] text-[var(--bg-primary)] text-xs uppercase tracking-widest"
            >
              RETURN TO STORE
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
