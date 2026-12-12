"use client";

import React, { useState, useEffect } from "react";
import { Product } from "@/data/products";
import { X, Trash2, CheckCircle2, Copy, ExternalLink, Check, MessageSquare } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { trackEvent } from "@/lib/analytics";
import { AnalyticsEventType } from "@prisma/client";

interface StoreCheckoutConfig {
  codEnabled: boolean;
  instapayEnabled: boolean;
  instapayLink: string;
  instapayHandle: string;
  freeShippingThresholdEgp: number;
  defaultShippingFee: number;
  shippingFeesByGovernorate: Record<string, number>;
}

export interface CartItem {
  product: Product;
  size: string;
  color: string;
  quantity: number;
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (index: number, quantity: number) => void;
  onRemoveItem: (index: number) => void;
  onClearCart: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}) => {
  const { tenant, lang, isRTL, t } = useStore();
  const [promoCode, setPromoCode] = useState("");
  const [promoError, setPromoError] = useState("");
  const [discount, setDiscount] = useState(0);
  const [promoApplied, setPromoApplied] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [storeConfig, setStoreConfig] = useState<StoreCheckoutConfig>({
    codEnabled: true,
    instapayEnabled: true,
    instapayLink: "https://ipn.eg/S/valves/instapay",
    instapayHandle: "valves@instapay",
    freeShippingThresholdEgp: tenant.shipping.freeShippingThresholdEgp,
    defaultShippingFee: tenant.shipping.standardShippingFeeEgp,
    shippingFeesByGovernorate: {
      Cairo: 65,
      Giza: 65,
      Alexandria: 75,
      "Delta (Mansoura / Tanta)": 85,
      "Upper Egypt (Assiut / Luxor / Aswan)": 110,
    },
  });

  const [instapayInfo, setInstapayInfo] = useState<{
    url: string;
    handle: string;
    amount: number;
    currency: string;
  } | null>(null);
  const [whatsappConfirmUrl, setWhatsappConfirmUrl] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [proofRef, setProofRef] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofSubmitted, setProofSubmitted] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    fetch("/api/store/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && json.data) {
          setStoreConfig(json.data);
          if (!json.data.codEnabled && json.data.instapayEnabled) {
            setPaymentMethod("INSTAPAY");
          }
        }
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  // Customer form inputs
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [governorate, setGovernorate] = useState("Cairo");
  const [customerCity, setCustomerCity] = useState("New Cairo");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "INSTAPAY">("COD");

  if (!isOpen) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const freeShippingThreshold = storeConfig.freeShippingThresholdEgp;
  const progressPercent = Math.min(100, (subtotal / freeShippingThreshold) * 100);
  const remainingForFreeShipping = Math.max(0, freeShippingThreshold - subtotal);
  const govFee =
    storeConfig.shippingFeesByGovernorate[governorate] ??
    storeConfig.defaultShippingFee;
  const shippingFee =
    subtotal >= freeShippingThreshold || subtotal === 0 ? 0 : govFee;
  const total = Math.max(0, subtotal - discount + shippingFee);

  const handleCopy = (label: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const applyPromo = () => {
    setPromoError("");
    if (promoCode.trim().toUpperCase() === "VALVES10") {
      setDiscount(subtotal * 0.1);
      setPromoApplied(true);
    } else {
      setPromoError(
        lang === "en"
          ? "Invalid code. Try 'VALVES10' for 10% off."
          : "كود غير صحيح. استخدم 'VALVES10' لخصم 10%."
      );
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (items.length === 0) return;

    if (!customerName.trim() || !customerPhone.trim() || !customerAddress.trim()) {
      setFormError(
        lang === "en"
          ? "Please complete your name, mobile number, and delivery address."
          : "يرجى إدخال الاسم ورقم الهاتف والعنوان التفصيلي."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/store/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          governorate,
          city: customerCity.trim() || governorate,
          address: customerAddress.trim(),
          notes: customerNotes.trim() || undefined,
          paymentMethod,
          couponCode: promoApplied ? promoCode.trim().toUpperCase() : undefined,
          items: items.map((i) => ({
            variantId: i.product.id,
            quantity: i.quantity,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json?.error?.message || "Failed to place order");
        return;
      }

      trackEvent(AnalyticsEventType.PURCHASE, { orderId: json.data.orderNumber });
      setConfirmedOrderId(json.data.orderNumber);
      setInstapayInfo(json.data.instapay || null);
      setWhatsappConfirmUrl(json.data.whatsapp?.confirmUrl || null);
      setCheckoutSuccess(true);
      onClearCart();
    } catch {
      setFormError("Network error while placing order");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proofRef.trim() && !proofUrl.trim()) return;
    const res = await fetch(`/api/store/orders/${confirmedOrderId}/payment-proof`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentReference: proofRef.trim() || undefined,
        paymentProofUrl: proofUrl.trim() || undefined,
      }),
    });
    if (res.ok) {
      setProofSubmitted(true);
    }
  };

  const resetDrawer = () => {
    setCheckoutSuccess(false);
    setIsCheckingOut(false);
    setInstapayInfo(null);
    setWhatsappConfirmUrl(null);
    setProofSubmitted(false);
    setProofRef("");
    setProofUrl("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden bg-[var(--surface-scrim)] backdrop-blur-sm animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={t("cart.title")}
    >
      <div className="fixed inset-y-0 end-0 max-w-full flex ps-6 sm:ps-10">
        <div className="w-screen max-w-md border-s border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] flex flex-col shadow-2xl transition-colors">
          {/* Header */}
          <div className="p-5 sm:p-6 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-[var(--accent)]" />
              <h2 className="font-heading font-extrabold text-sm sm:text-base uppercase tracking-widest">
                {t("cart.title")}
              </h2>
            </div>
            <button
              onClick={resetDrawer}
              className="p-1.5 border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>

          {/* SUCCESS / INSTAPAY PAYMENT PANEL */}
          {checkoutSuccess ? (
            <div className="p-6 flex-1 flex flex-col overflow-y-auto">
              <div className="text-center mb-6">
                <div className="w-12 h-12 mx-auto border border-[var(--status-success)] text-[var(--status-success)] flex items-center justify-center mb-4">
                  <CheckCircle2 size={26} />
                </div>
                <h3 className="font-heading font-extrabold text-lg uppercase mb-1">
                  {instapayInfo
                    ? lang === "ar"
                      ? "بانتظار تحويل إنستاباي"
                      : "COMPLETE INSTAPAY TRANSFER"
                    : t("cart.orderSuccess")}
                </h3>
                <div className="inline-block text-xs font-mono text-[var(--ink-primary)] bg-[var(--bg-secondary)] px-3 py-1 border border-[var(--border-hairline)]">
                  #{confirmedOrderId}
                </div>
              </div>

              {instapayInfo ? (
                <div className="space-y-4 font-mono text-xs flex-1">
                  <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-secondary)]/50 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--ink-secondary)]">EXACT AMOUNT</span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[var(--accent)] tabular-nums">
                          {instapayInfo.amount.toLocaleString()} {instapayInfo.currency}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy("amount", String(instapayInfo.amount))}
                          className="px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-primary)] text-[10px] flex items-center gap-1 cursor-pointer"
                        >
                          {copiedField === "amount" ? <Check size={11} /> : <Copy size={11} />}
                          <span>{copiedField === "amount" ? "COPIED" : "COPY"}</span>
                        </button>
                      </div>
                    </div>

                    {instapayInfo.handle && (
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--ink-secondary)]">IPA HANDLE</span>
                        <div className="flex items-center gap-2">
                          <span className="font-bold">{instapayInfo.handle}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy("handle", instapayInfo.handle)}
                            className="px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-primary)] text-[10px] flex items-center gap-1 cursor-pointer"
                          >
                            {copiedField === "handle" ? <Check size={11} /> : <Copy size={11} />}
                            <span>{copiedField === "handle" ? "COPIED" : "COPY"}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    <a
                      href={instapayInfo.url}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full py-3 bg-[var(--accent)] text-white font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:opacity-90 transition"
                    >
                      <span>OPEN INSTAPAY</span>
                      <ExternalLink size={14} />
                    </a>
                  </div>

                  {proofSubmitted ? (
                    <div className="p-3 border border-[var(--status-success)] bg-[var(--status-success)]/10 text-[var(--status-success)] font-bold text-center">
                      ✓ Transfer proof submitted for #{confirmedOrderId}. Atelier verification in progress.
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitProof} className="p-4 border border-[var(--border-hairline)] space-y-3">
                      <div className="font-bold uppercase text-[10px] text-[var(--ink-secondary)]">
                        SUBMIT TRANSFER REFERENCE OR RECEIPT URL
                      </div>
                      <input
                        type="text"
                        value={proofRef}
                        onChange={(e) => setProofRef(e.target.value)}
                        placeholder="InstaPay Reference # (e.g. IPN-94821)"
                        className="w-full p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-primary)] text-xs"
                      />
                      <input
                        type="url"
                        value={proofUrl}
                        onChange={(e) => setProofUrl(e.target.value)}
                        placeholder="Receipt Screenshot URL (optional)"
                        className="w-full p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-primary)] text-xs"
                      />
                      <button
                        type="submit"
                        className="w-full py-2.5 bg-[var(--ink-primary)] text-[var(--bg-primary)] font-bold uppercase tracking-wider cursor-pointer"
                      >
                        SUBMIT PAYMENT PROOF
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const msg = `InstaPay Payment Proof for Order #${confirmedOrderId} (${instapayInfo.amount} ${instapayInfo.currency}) - Ref: ${proofRef || "Attached"}`;
                          window.open(`https://wa.me/201012345678?text=${encodeURIComponent(msg)}`, "_blank");
                        }}
                        className="w-full py-2 border border-[var(--border-hairline)] flex items-center justify-center gap-1.5 text-[10px] uppercase cursor-pointer"
                      >
                        <MessageSquare size={12} />
                        <span>SEND RECEIPT VIA WHATSAPP</span>
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <div className="text-center space-y-4">
                  <p className="text-xs font-light text-[var(--ink-secondary)] leading-relaxed">
                    {t("cart.orderSuccessMsg")}
                  </p>
                  {whatsappConfirmUrl && (
                    <a
                      href={whatsappConfirmUrl}
                      className="inline-flex items-center gap-2 px-4 py-2 border border-[var(--status-success)] text-[var(--status-success)] font-mono text-[11px] uppercase hover:bg-[var(--status-success)]/10"
                    >
                      <MessageSquare size={13} />
                      <span>CONFIRM COD DISPATCH (WHATSAPP LINK)</span>
                    </a>
                  )}
                </div>
              )}

              <button
                onClick={resetDrawer}
                className="w-full mt-6 py-3.5 bg-[var(--ink-primary)] text-[var(--bg-primary)] font-mono text-xs uppercase tracking-widest border border-[var(--ink-primary)] hover:opacity-90 transition cursor-pointer"
              >
                {t("cart.exploreBtn")}
              </button>
            </div>
          ) : isCheckingOut ? (
            /* CHECKOUT FORM VIEW */
            <div className="flex-1 flex flex-col overflow-y-auto">
              <div className="p-5 border-b border-[var(--border-hairline)] bg-[var(--bg-secondary)]/50 flex items-center justify-between">
                <span className="font-heading font-bold text-xs uppercase tracking-wider">
                  CHECKOUT / الدفع والشحن
                </span>
                <button
                  type="button"
                  onClick={() => setIsCheckingOut(false)}
                  className="text-xs font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] underline"
                >
                  ← {lang === "en" ? "Back to Bag" : "العودة للحقيبة"}
                </button>
              </div>

              <form onSubmit={handleCreateOrder} className="p-6 space-y-4 text-xs font-mono flex-1">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[var(--ink-secondary)] mb-1">
                    {t("cart.fullName")} *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ahmed El-Sayed"
                    className="w-full p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-primary)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--ink-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-[var(--ink-secondary)] mb-1">
                    {t("cart.phone")} *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="01012345678"
                    className="w-full p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-primary)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--ink-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-[var(--ink-secondary)] mb-1">
                    GOVERNORATE *
                  </label>
                  <select
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value)}
                    className="w-full p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-primary)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--ink-primary)] cursor-pointer"
                  >
                    {Object.entries(storeConfig.shippingFeesByGovernorate).map(([gov, fee]) => (
                      <option key={gov} value={gov}>
                        {gov} ({fee} EGP)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-[var(--ink-secondary)] mb-1">
                    {t("cart.city")} *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerCity}
                    onChange={(e) => setCustomerCity(e.target.value)}
                    placeholder="New Cairo / Zamalek"
                    className="w-full p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-primary)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--ink-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-[var(--ink-secondary)] mb-1">
                    {t("cart.address")} *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="Building 14, Street 9, Apt 3"
                    className="w-full p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-primary)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--ink-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-[var(--ink-secondary)] mb-1">
                    {t("cart.notes")}
                  </label>
                  <input
                    type="text"
                    value={customerNotes}
                    onChange={(e) => setCustomerNotes(e.target.value)}
                    placeholder="Leave with building security if unavailable"
                    className="w-full p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-primary)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--ink-primary)]"
                  />
                </div>

                <div className="pt-2">
                  <label className="block text-[10px] uppercase font-bold text-[var(--ink-secondary)] mb-2">
                    {t("cart.paymentMethod")}
                  </label>
                  <div className="space-y-2">
                    {storeConfig.codEnabled && (
                      <label className="flex items-center gap-2 p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-primary)] cursor-pointer">
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={paymentMethod === "COD"}
                          onChange={() => setPaymentMethod("COD")}
                          className="accent-[var(--accent)]"
                        />
                        <span>{t("cart.cod")}</span>
                      </label>
                    )}
                    {storeConfig.instapayEnabled && (
                      <label className="flex items-center gap-2 p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-primary)] cursor-pointer">
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={paymentMethod === "INSTAPAY"}
                          onChange={() => setPaymentMethod("INSTAPAY")}
                          className="accent-[var(--accent)]"
                        />
                        <span>INSTAPAY DIRECT LINK (ZERO FEES)</span>
                      </label>
                    )}
                  </div>
                </div>

                {/* Totals Summary */}
                <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-secondary)]/50 space-y-1.5 mt-4">
                  <div className="flex justify-between text-[var(--ink-secondary)]">
                    <span>{t("cart.subtotal")}</span>
                    <span>{subtotal.toLocaleString()} EGP</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-[var(--accent)]">
                      <span>{t("cart.discount")}</span>
                      <span>-{discount.toLocaleString()} EGP</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[var(--ink-secondary)]">
                    <span>{t("cart.shipping")}</span>
                    <span>{shippingFee === 0 ? t("cart.free") : `${shippingFee} EGP`}</span>
                  </div>
                  <div className="flex justify-between font-bold text-sm pt-2 border-t border-[var(--border-hairline)] text-[var(--ink-primary)]">
                    <span>{t("cart.total")}</span>
                    <span>{total.toLocaleString()} EGP</span>
                  </div>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="p-3 border border-[var(--status-danger)] bg-[var(--status-danger)]/10 text-[var(--status-danger)] text-[11px] font-mono"
                  >
                    {formError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-4 bg-[var(--ink-primary)] text-[var(--bg-primary)] font-mono text-xs uppercase tracking-widest border border-[var(--ink-primary)] hover:opacity-90 transition mt-4 cursor-pointer disabled:opacity-60"
                >
                  {submitting
                    ? "PROCESSING..."
                    : paymentMethod === "INSTAPAY"
                      ? "GENERATE INSTAPAY LINK & CHECKOUT"
                      : t("cart.placeOrder")}
                </button>
              </form>
            </div>
          ) : (
            /* BAG ITEMS VIEW */
            <div className="flex-1 flex flex-col justify-between overflow-y-auto">
              {/* Free shipping status bar */}
              <div className="p-4 border-b border-[var(--border-hairline)] bg-[var(--bg-secondary)]/50">
                <div className="flex justify-between text-[11px] font-mono text-[var(--ink-secondary)] mb-2">
                  <span>
                    {remainingForFreeShipping > 0
                      ? `${remainingForFreeShipping.toLocaleString()} EGP ${t("cart.freeShippingProgress")}`
                      : t("cart.freeShippingUnlocked")}
                  </span>
                  <span className="font-bold text-[var(--ink-primary)]">{Math.round(progressPercent)}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={Math.round(progressPercent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Free shipping progress"
                  className="w-full h-1 bg-[var(--border-hairline)]"
                >
                  <div
                    className="h-full bg-[var(--accent)] transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {items.length === 0 ? (
                <div className="p-8 flex-1 flex flex-col items-center justify-center text-center">
                  <p className="text-xs font-mono uppercase tracking-widest text-[var(--ink-secondary)] mb-6">
                    {t("cart.empty")}
                  </p>
                  <button
                    onClick={onClose}
                    className="px-6 py-3 bg-[var(--ink-primary)] text-[var(--bg-primary)] font-mono text-xs uppercase tracking-widest border border-[var(--ink-primary)] hover:opacity-90 transition"
                  >
                    {t("cart.exploreBtn")}
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-hairline)] flex-1 overflow-y-auto">
                  {items.map((item, idx) => (
                    <div key={idx} className="p-5 flex gap-4">
                      <img
                        src={item.product.image}
                        alt={item.product.name}
                        className="w-16 h-20 object-cover border border-[var(--border-hairline)] bg-[var(--bg-secondary)] shrink-0"
                      />
                      <div className="flex-1 flex flex-col justify-between">
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <h4 className="font-heading font-bold text-xs uppercase text-[var(--ink-primary)]">
                              {item.product.name}
                            </h4>
                            <div className="text-[10px] font-mono text-[var(--ink-secondary)] uppercase mt-0.5">
                              {item.size} · {item.color}
                            </div>
                          </div>
                          <button
                            onClick={() => onRemoveItem(idx)}
                            className="text-[var(--ink-secondary)] hover:text-[var(--status-danger)] p-1 transition"
                            title="Remove item"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        <div className="flex justify-between items-center mt-3">
                          <div className="flex items-center border border-[var(--border-hairline)] bg-[var(--bg-primary)]">
                            <button
                              onClick={() => onUpdateQuantity(idx, Math.max(1, item.quantity - 1))}
                              className="px-2 py-0.5 text-xs font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                            >
                              -
                            </button>
                            <span className="px-2 text-xs font-mono text-[var(--ink-primary)] font-bold">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => onUpdateQuantity(idx, item.quantity + 1)}
                              className="px-2 py-0.5 text-xs font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                            >
                              +
                            </button>
                          </div>

                          <span className="font-mono font-medium text-xs text-[var(--ink-primary)]">
                            {(item.product.price * item.quantity).toLocaleString()} EGP
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Promo Code & Bottom Checkout Bar */}
              {items.length > 0 && (
                <div className="p-5 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] space-y-4">
                  {/* Promo Input */}
                  <div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        aria-label={t("cart.promoPlaceholder")}
                        placeholder={t("cart.promoPlaceholder")}
                        value={promoCode}
                        onChange={(e) => {
                          setPromoCode(e.target.value);
                          if (promoError) setPromoError("");
                        }}
                        className="flex-1 p-2.5 text-xs font-mono uppercase border border-[var(--border-hairline)] bg-[var(--bg-primary)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--ink-primary)]"
                      />
                      <button
                        type="button"
                        onClick={applyPromo}
                        className="px-4 py-2.5 border border-[var(--border-hairline)] bg-[var(--bg-secondary)] text-[var(--ink-primary)] text-xs font-mono font-bold uppercase hover:bg-[var(--ink-primary)] hover:text-[var(--bg-primary)] transition cursor-pointer"
                      >
                        {t("cart.apply")}
                      </button>
                    </div>
                    {promoError && (
                      <p role="alert" className="mt-1.5 text-[11px] font-mono text-[var(--status-danger)]">
                        {promoError}
                      </p>
                    )}
                  </div>

                  {/* Pricing Breakdown */}
                  <div className="space-y-1.5 text-xs font-mono">
                    <div className="flex justify-between text-[var(--ink-secondary)]">
                      <span>{t("cart.subtotal")}</span>
                      <span>{subtotal.toLocaleString()} EGP</span>
                    </div>
                    {discount > 0 && (
                      <div className="flex justify-between text-[var(--accent)]">
                        <span>{t("cart.discount")} (10%)</span>
                        <span>-{discount.toLocaleString()} EGP</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[var(--ink-secondary)]">
                      <span>{t("cart.shipping")}</span>
                      <span>{shippingFee === 0 ? t("cart.free") : `${shippingFee} EGP`}</span>
                    </div>
                    <div className="flex justify-between font-bold text-sm pt-2 border-t border-[var(--border-hairline)] text-[var(--ink-primary)]">
                      <span>{t("cart.total")}</span>
                      <span>{total.toLocaleString()} EGP</span>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      trackEvent(AnalyticsEventType.BEGIN_CHECKOUT);
                      setIsCheckingOut(true);
                    }}
                    className="w-full py-4 bg-[var(--ink-primary)] text-[var(--bg-primary)] font-mono text-xs uppercase tracking-widest border border-[var(--ink-primary)] hover:opacity-90 active:scale-[0.99] transition flex items-center justify-center gap-2 font-bold cursor-pointer"
                  >
                    <span>{t("cart.checkout")}</span>
                  </button>

                  {/* WhatsApp Concierge Checkout for Egyptian Patrons */}
                  <button
                    type="button"
                    onClick={() => {
                      const itemsSummary = items
                        .map(
                          (it) =>
                            `• ${it.product.name} [${it.size} / ${it.color}] ×${it.quantity}`
                        )
                        .join("%0A");
                      const text = `VALVES Atelier Concierge Order:%0A${itemsSummary}%0A%0ATotal: ${total.toLocaleString()} EGP`;
                      window.open(`https://wa.me/201012345678?text=${text}`, "_blank");
                    }}
                    className="w-full py-3 bg-[var(--bg-secondary)] text-[var(--ink-primary)] font-mono text-xs uppercase tracking-wider border border-[var(--border-hairline)] hover:border-[var(--ink-primary)] transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{lang === "ar" ? "طلب مباشر عبر واتساب كونسيرج" : "1-CLICK WHATSAPP CONCIERGE"}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CartDrawer;
