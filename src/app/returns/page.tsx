"use client";

import React, { useState } from "react";
import Link from "next/link";
import { StoreProvider, useStore } from "@/context/StoreContext";
import { ArrowLeft, CheckCircle2, RefreshCw, Sun, Moon } from "lucide-react";

interface ExchangeVariant {
  id: string;
  sku: string;
  productName: string;
  size: string;
  color: string;
  stockQty: number;
}

function ReturnsPortalContent() {
  const { tenant, lang, isRTL, isDark, toggleTheme, toggleLang } = useStore();
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [loading, setLoading] = useState(false);

  const [verifiedOrder, setVerifiedOrder] = useState<{
    orderNumber: string;
    customerName: string;
    status: string;
    items: { productName: string; size: string; color: string; quantity: number }[];
  } | null>(null);
  const [variants, setVariants] = useState<ExchangeVariant[]>([]);

  const [type, setType] = useState<"EXCHANGE" | "RETURN">("EXCHANGE");
  const [reason, setReason] = useState("");
  const [requestedVariantId, setRequestedVariantId] = useState("");
  const [submittedId, setSubmittedId] = useState("");

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError("");
    setLoading(true);
    try {
      const res = await fetch(
        `/api/store/returns?orderNumber=${encodeURIComponent(orderNumber)}&phone=${encodeURIComponent(phone)}`
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        setLookupError(json?.error?.message || "Order not found");
        return;
      }
      setVerifiedOrder(json.data.order);
      setVariants(json.data.availableExchangeVariants || []);
      if (json.data.availableExchangeVariants?.length > 0) {
        setRequestedVariantId(json.data.availableExchangeVariants[0].id);
      }
    } catch {
      setLookupError("Network error");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError("");
    setLoading(true);
    try {
      const res = await fetch("/api/store/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber,
          phone,
          type,
          reason,
          requestedVariantId: type === "EXCHANGE" ? requestedVariantId : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setLookupError(json?.error?.message || "Failed to submit request");
        return;
      }
      setSubmittedId(json.data.id);
    } catch {
      setLookupError("Failed to submit request");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--ink-primary)] flex flex-col">
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-heading font-extrabold tracking-[0.2em] uppercase text-sm">
          <ArrowLeft className="w-4 h-4" />
          <span>{isRTL ? tenant.brandNameAr : tenant.brandName} // {isRTL ? "الاستبدال والاسترجاع" : "RETURNS PORTAL"}</span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleLang}
            className="px-2.5 py-1 border border-[var(--border-hairline)] font-mono text-xs cursor-pointer"
          >
            {lang === "en" ? "AR" : "EN"}
          </button>
          <button
            onClick={toggleTheme}
            className="p-1.5 border border-[var(--border-hairline)] cursor-pointer"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto p-6 py-12 font-mono text-xs">
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 sm:p-8">
          <div className="flex items-center gap-2 mb-2 text-[var(--accent)]">
            <RefreshCw className="w-4 h-4" />
            <span className="text-[10px] uppercase tracking-widest">
              {isRTL ? "بوابة الاستبدال الذاتية خلال 14 يوماً" : "14-DAY SELF-SERVE ARCHIVE RETURNS"}
            </span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl uppercase mb-6">
            {isRTL ? "طلب استبدال مقاس أو استرجاع" : "REQUEST EXCHANGE OR RETURN"}
          </h1>

          {lookupError && (
            <div role="alert" className="mb-4 p-3 border border-[var(--status-danger)] text-[var(--status-danger)]">
              {lookupError}
            </div>
          )}

          {submittedId ? (
            <div className="text-center py-6 space-y-4">
              <CheckCircle2 className="w-10 h-10 mx-auto text-[var(--status-success)]" />
              <div className="font-heading font-bold text-lg uppercase">
                {isRTL ? "تم استلام طلبك بنجاح" : "RETURN REQUEST LOGGED"}
              </div>
              <div className="inline-block px-3 py-1 bg-[var(--bg-secondary)] border border-[var(--border-hairline)]">
                REF: #{submittedId}
              </div>
              <p className="text-[var(--ink-secondary)]">
                {isRTL
                  ? "سيقوم فريق العمليات بمراجعة طلبك والتواصل معك لتنسيق المندوب."
                  : "Our operations team will review and coordinate courier pickup shortly."}
              </p>
              <Link
                href="/"
                className="inline-block px-6 py-3 bg-[var(--ink-primary)] text-[var(--bg-primary)] uppercase tracking-widest"
              >
                {isRTL ? "العودة للمتجر" : "BACK TO STORE"}
              </Link>
            </div>
          ) : !verifiedOrder ? (
            <form onSubmit={handleLookup} className="space-y-4">
              <div>
                <label className="block text-[10px] uppercase text-[var(--ink-secondary)] mb-1">
                  {isRTL ? "رقم الطلب *" : "ORDER NUMBER *"}
                </label>
                <input
                  type="text"
                  required
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="VLV-8921"
                  className="w-full p-3 border border-[var(--border-hairline)] bg-[var(--bg-primary)] uppercase"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[var(--ink-secondary)] mb-1">
                  {isRTL ? "رقم الهاتف المسجل بالطلب *" : "MOBILE NUMBER *"}
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01012345678"
                  className="w-full p-3 border border-[var(--border-hairline)] bg-[var(--bg-primary)]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 bg-[var(--ink-primary)] text-[var(--bg-primary)] uppercase tracking-widest font-bold cursor-pointer"
              >
                {loading ? "VERIFYING..." : isRTL ? "التحقق من الطلب" : "VERIFY ORDER"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmitReturn} className="space-y-4">
              <div className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-secondary)]/40">
                <div className="font-bold">
                  #{verifiedOrder.orderNumber} — {verifiedOrder.customerName}
                </div>
                <div className="text-[10px] text-[var(--ink-secondary)] mt-1">
                  {verifiedOrder.items
                    .map((i) => `${i.productName} [${i.size}/${i.color}] x${i.quantity}`)
                    .join(" · ")}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setType("EXCHANGE")}
                  className={`py-2.5 border uppercase font-bold cursor-pointer ${
                    type === "EXCHANGE"
                      ? "bg-[var(--ink-primary)] text-[var(--bg-primary)] border-[var(--ink-primary)]"
                      : "border-[var(--border-hairline)]"
                  }`}
                >
                  {isRTL ? "استبدال مقاس" : "SIZE EXCHANGE"}
                </button>
                <button
                  type="button"
                  onClick={() => setType("RETURN")}
                  className={`py-2.5 border uppercase font-bold cursor-pointer ${
                    type === "RETURN"
                      ? "bg-[var(--ink-primary)] text-[var(--bg-primary)] border-[var(--ink-primary)]"
                      : "border-[var(--border-hairline)]"
                  }`}
                >
                  {isRTL ? "استرجاع" : "FULL RETURN"}
                </button>
              </div>

              {type === "EXCHANGE" && (
                <div>
                  <label className="block text-[10px] uppercase text-[var(--ink-secondary)] mb-1">
                    {isRTL ? "اختر المقاس البديل المتاح *" : "SELECT AVAILABLE REPLACEMENT SIZE *"}
                  </label>
                  <select
                    value={requestedVariantId}
                    onChange={(e) => setRequestedVariantId(e.target.value)}
                    className="w-full p-3 border border-[var(--border-hairline)] bg-[var(--bg-primary)]"
                  >
                    {variants.map((vr) => (
                      <option key={vr.id} value={vr.id}>
                        {vr.productName} — {vr.size} / {vr.color} ({vr.stockQty} in stock)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[10px] uppercase text-[var(--ink-secondary)] mb-1">
                  {isRTL ? "السبب *" : "REASON *"}
                </label>
                <textarea
                  required
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={isRTL ? "مثال: المقاس أكبر من المطلوب" : "e.g. Need one size smaller"}
                  className="w-full p-3 border border-[var(--border-hairline)] bg-[var(--bg-primary)]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 bg-[var(--accent)] text-white uppercase tracking-widest font-bold cursor-pointer"
              >
                {loading ? "SUBMITTING..." : isRTL ? "إرسال الطلب" : "SUBMIT REQUEST"}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

export default function ReturnsPage() {
  return (
    <StoreProvider>
      <ReturnsPortalContent />
    </StoreProvider>
  );
}
