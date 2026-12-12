"use client";

import React, { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Check, Copy, CreditCard, ExternalLink, ShieldCheck } from "lucide-react";

interface PlanInfo {
  plan: "FREE" | "STARTER" | "PRO";
  monthlyPriceEgp: number;
  maxProducts: number;
  maxOrdersPerMonth: number;
}

interface SubscriptionRequestItem {
  id: string;
  requestedPlan: "FREE" | "STARTER" | "PRO";
  amountEgp: number;
  paymentReference: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
}

export default function AdminBillingPage() {
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [selectedPlanForPay, setSelectedPlanForPay] = useState<PlanInfo | null>(null);
  const [paymentReference, setPaymentReference] = useState("");
  const [notes, setNotes] = useState("");
  const [feedback, setFeedback] = useState("");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [data, setData] = useState<{
    tenant: {
      name: string;
      slug: string;
      plan: "FREE" | "STARTER" | "PRO";
      subscriptionStatus: string;
      trialEndsAt?: string;
    };
    limits: PlanInfo;
    allPlans: PlanInfo[];
    usage: { productsCount: number; ordersThisMonth: number };
    provider: string;
    platformPayment?: {
      instapayLink?: string;
      instapayHandle?: string;
    };
    requests?: SubscriptionRequestItem[];
  } | null>(null);

  const loadBilling = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/billing");
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBilling();
  }, []);

  const hasPlatformInstapay = Boolean(
    data?.platformPayment?.instapayLink || data?.platformPayment?.instapayHandle
  );

  const handleCopy = (label: string, val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleSelectPlan = async (planObj: PlanInfo) => {
    setFeedback("");
    if (planObj.plan !== "FREE" && hasPlatformInstapay) {
      setSelectedPlanForPay(planObj);
      setPaymentReference("");
      setNotes("");
      return;
    }

    setUpdating(true);
    try {
      const res = await fetch("/api/admin/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetPlan: planObj.plan }),
      });
      if (res.ok) {
        await loadBilling();
      }
    } finally {
      setUpdating(false);
    }
  };

  const handleSubmitInstapayProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlanForPay) return;
    setUpdating(true);
    setFeedback("");
    try {
      const res = await fetch("/api/admin/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetPlan: selectedPlanForPay.plan,
          paymentReference,
          notes,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setSelectedPlanForPay(null);
        setPaymentReference("");
        setNotes("");
        setFeedback("Payment proof submitted! Your plan will activate once verified by Super Admin.");
        await loadBilling();
      } else {
        setFeedback(json.error || "Failed to submit payment proof");
      }
    } finally {
      setUpdating(false);
    }
  };

  return (
    <AdminShell
      title="SUBSCRIPTION & BILLING"
      subtitle="SAAS PLAN LIMITS, USAGE METERS & PAYMENT ADAPTER"
    >
      {loading || !data ? (
        <div className="p-12 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-center font-mono text-xs text-[var(--ink-secondary)]">
          LOADING SUBSCRIPTION DETAILS...
        </div>
      ) : (
        <div className="space-y-6">
          {feedback && (
            <div className="p-4 border border-[var(--accent)] bg-[var(--bg-elevated)] font-mono text-xs text-[var(--ink-primary)]">
              {feedback}
            </div>
          )}

          {/* Current Plan & Usage */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                  CURRENT PLAN
                </span>
                <CreditCard className="w-4 h-4 text-[var(--accent)]" />
              </div>
              <div className="font-heading font-extrabold text-2xl">{data.tenant.plan}</div>
              <div className="mt-2 font-mono text-[11px] text-[var(--status-success)]">
                STATUS: {data.tenant.subscriptionStatus}
              </div>
            </div>

            <div className="p-5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] block mb-2">
                PRODUCTS USAGE
              </span>
              <div className="font-mono font-bold text-xl tabular-nums">
                {data.usage.productsCount} /{" "}
                {data.limits.maxProducts === -1 ? "UNLIMITED" : data.limits.maxProducts}
              </div>
              <div className="mt-3 h-1.5 bg-[var(--bg-secondary)]">
                <div
                  className="h-full bg-[var(--accent)]"
                  style={{
                    width:
                      data.limits.maxProducts === -1
                        ? "25%"
                        : `${Math.min(100, (data.usage.productsCount / data.limits.maxProducts) * 100)}%`,
                  }}
                />
              </div>
            </div>

            <div className="p-5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] block mb-2">
                MONTHLY ORDERS
              </span>
              <div className="font-mono font-bold text-xl tabular-nums">
                {data.usage.ordersThisMonth} /{" "}
                {data.limits.maxOrdersPerMonth === -1 ? "UNLIMITED" : data.limits.maxOrdersPerMonth}
              </div>
              <div className="mt-3 h-1.5 bg-[var(--bg-secondary)]">
                <div
                  className="h-full bg-[var(--ink-primary)]"
                  style={{
                    width:
                      data.limits.maxOrdersPerMonth === -1
                        ? "20%"
                        : `${Math.min(100, (data.usage.ordersThisMonth / data.limits.maxOrdersPerMonth) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Direct InstaPay Checkout Panel */}
          {selectedPlanForPay && (
            <form
              onSubmit={handleSubmitInstapayProof}
              className="p-6 border border-[var(--accent)] bg-[var(--bg-elevated)] space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <div>
                  <h3 className="font-heading font-extrabold text-sm uppercase">
                    PAY VIA INSTAPAY — {selectedPlanForPay.plan} PLAN
                  </h3>
                  <p className="font-mono text-xs text-[var(--ink-secondary)]">
                    Transfer exact amount via InstaPay, then enter your transfer reference below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPlanForPay(null)}
                  className="font-mono text-xs uppercase text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  CANCEL
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-primary)]">
                  <span className="block font-mono text-[10px] uppercase text-[var(--ink-secondary)]">
                    EXACT AMOUNT
                  </span>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="font-mono font-bold text-lg tabular-nums">
                      {selectedPlanForPay.monthlyPriceEgp.toLocaleString()} EGP
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy("amount", String(selectedPlanForPay.monthlyPriceEgp))
                      }
                      className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[var(--accent)] cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedField === "amount" ? "COPIED" : "COPY"}</span>
                    </button>
                  </div>
                </div>

                {data.platformPayment?.instapayHandle && (
                  <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-primary)]">
                    <span className="block font-mono text-[10px] uppercase text-[var(--ink-secondary)]">
                      PLATFORM INSTAPAY HANDLE
                    </span>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-xs truncate">
                        {data.platformPayment.instapayHandle}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy("handle", data.platformPayment?.instapayHandle || "")
                        }
                        className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[var(--accent)] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedField === "handle" ? "COPIED" : "COPY"}</span>
                      </button>
                    </div>
                  </div>
                )}

                {data.platformPayment?.instapayLink && (
                  <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-primary)] flex items-center justify-center">
                    <a
                      href={data.platformPayment.instapayLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-[var(--accent)] text-white font-mono text-xs uppercase tracking-wider"
                    >
                      <span>OPEN INSTAPAY</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[var(--ink-secondary)] mb-1">
                    INSTAPAY TRANSFER REFERENCE *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="e.g. IPN-99887766"
                    className="w-full p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-primary)] font-mono text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[var(--ink-secondary)] mb-1">
                    NOTES (OPTIONAL)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Sender name or phone..."
                    className="w-full p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-primary)] font-mono text-xs outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={updating}
                  className="px-6 py-2.5 bg-[var(--ink-primary)] text-[var(--bg-primary)] font-mono text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {updating ? "SUBMITTING..." : "SUBMIT PAYMENT PROOF"}
                </button>
              </div>
            </form>
          )}

          {/* Plans Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {data.allPlans.map((p) => {
              const isCurrent = p.plan === data.tenant.plan;
              return (
                <div
                  key={p.plan}
                  className={`p-6 border bg-[var(--bg-elevated)] flex flex-col justify-between ${
                    isCurrent ? "border-[var(--accent)]" : "border-[var(--border-hairline)]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-mono text-xs font-bold uppercase tracking-widest">
                        {p.plan}
                      </span>
                      {isCurrent && (
                        <span className="px-2 py-0.5 bg-[var(--accent)] text-white font-mono text-[9px] uppercase">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="font-heading font-extrabold text-2xl tabular-nums mb-4">
                      {p.monthlyPriceEgp.toLocaleString()} EGP
                      <span className="text-xs font-mono font-normal text-[var(--ink-secondary)]">
                        /mo
                      </span>
                    </div>
                    <ul className="space-y-2 mb-6 font-mono text-xs text-[var(--ink-secondary)]">
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>
                          {p.maxProducts === -1 ? "Unlimited products" : `Up to ${p.maxProducts} products`}
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>
                          {p.maxOrdersPerMonth === -1
                            ? "Unlimited monthly orders"
                            : `Up to ${p.maxOrdersPerMonth} orders/mo`}
                        </span>
                      </li>
                    </ul>
                  </div>

                  <button
                    disabled={isCurrent || updating}
                    onClick={() => handleSelectPlan(p)}
                    className={`w-full py-2.5 font-mono text-xs uppercase tracking-wider border transition cursor-pointer disabled:opacity-50 ${
                      isCurrent
                        ? "border-[var(--border-hairline)] text-[var(--ink-secondary)]"
                        : "bg-[var(--ink-primary)] text-[var(--bg-primary)] border-[var(--ink-primary)] hover:opacity-90"
                    }`}
                  >
                    {isCurrent
                      ? "CURRENT PLAN"
                      : p.plan !== "FREE" && hasPlatformInstapay
                      ? `PAY & UPGRADE TO ${p.plan}`
                      : `SWITCH TO ${p.plan}`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Subscription Requests History */}
          {data.requests && data.requests.length > 0 && (
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] overflow-x-auto">
              <div className="px-4 py-3 border-b border-[var(--border-hairline)] font-heading font-extrabold text-xs uppercase tracking-wider">
                PAYMENT REQUESTS HISTORY
              </div>
              <table className="w-full text-start font-mono text-xs tabular-nums">
                <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-hairline)] text-[10px] uppercase text-[var(--ink-secondary)]">
                  <tr>
                    <th className="py-2.5 px-4">Plan</th>
                    <th className="py-2.5 px-3">Amount</th>
                    <th className="py-2.5 px-3">Reference</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {data.requests.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 px-4 font-bold">{r.requestedPlan}</td>
                      <td className="py-2.5 px-3">{r.amountEgp.toLocaleString()} EGP</td>
                      <td className="py-2.5 px-3">{r.paymentReference}</td>
                      <td className="py-2.5 px-3">{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-secondary)] font-mono text-xs flex items-center gap-2 text-[var(--ink-secondary)]">
            <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
            <span>Billing Adapter: {data.provider}</span>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
