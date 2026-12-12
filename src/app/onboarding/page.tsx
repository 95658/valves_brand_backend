"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";

const COLOR_PRESETS = ["#A64B2A", "#0D0E10", "#1E40AF", "#2D5A3D", "#9E2A2B"];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Step 1
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [slug, setSlug] = useState("");

  // Step 2
  const [primaryColor, setPrimaryColor] = useState("#A64B2A");
  const [currency, setCurrency] = useState<"EGP" | "SAR" | "AED" | "USD">("EGP");
  const [logoUrl, setLogoUrl] = useState("");

  // Step 3
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slug || slug === name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")) {
      setSlug(val.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
    }
  };

  const handleNext = () => {
    setError("");
    if (step === 1) {
      if (name.trim().length < 2 || slug.trim().length < 2) {
        setError("Brand name and subdomain slug (min 2 chars) are required.");
        return;
      }
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!ownerName.trim() || !ownerEmail.trim() || ownerPassword.length < 6) {
      setError("Please fill owner name, valid email, and password (min 6 chars).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          nameAr: nameAr.trim() || undefined,
          slug: slug.trim(),
          primaryColor,
          currency,
          logoUrl: logoUrl.trim() || undefined,
          ownerName: ownerName.trim(),
          ownerEmail: ownerEmail.trim(),
          ownerPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to provision store");
        return;
      }
      router.push(data.adminUrl || "/admin");
    } catch {
      setError("Network error while provisioning store");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--ink-primary)] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 sm:px-6 h-16 flex items-center justify-between">
        <Link href="/" className="font-heading font-extrabold tracking-[0.2em] text-sm uppercase">
          VALVES CLOUD // ONBOARDING
        </Link>
        <span className="font-mono text-xs text-[var(--ink-secondary)] tabular-nums">
          STEP {step} OF 3
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12 md:py-16">
        <div className="w-full max-w-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 sm:p-8">
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl uppercase tracking-tight mb-6">
            LAUNCH YOUR BRAND
          </h1>
          {/* Stepper Bar */}
          <div className="grid grid-cols-3 gap-2 mb-8">
            {[
              { num: 1, label: "1. IDENTITY" },
              { num: 2, label: "2. BRANDING" },
              { num: 3, label: "3. ADMIN" },
            ].map((item) => (
              <div
                key={item.num}
                className={`py-2 px-3 border font-mono text-[10px] uppercase tracking-wider flex items-center justify-between ${
                  step === item.num
                    ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)] font-bold"
                    : step > item.num
                      ? "border-[var(--status-success)] text-[var(--status-success)]"
                      : "border-[var(--border-hairline)] text-[var(--ink-secondary)]"
                }`}
              >
                <span>{item.label}</span>
                {step > item.num && <Check className="w-3 h-3" />}
              </div>
            ))}
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3 border border-[var(--status-danger)] bg-[var(--status-danger)]/10 text-[var(--status-danger)] font-mono text-xs"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {step === 1 && (
              <>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                    Brand Name (English) *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g. KINETIC CAIRO"
                    className="w-full p-3 border border-[var(--border-hairline)] bg-[var(--bg-primary)] font-mono text-xs outline-none focus:border-[var(--ink-primary)]"
                    required
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                    Brand Name (Arabic - Optional)
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    placeholder="مثال: كينيتك القاهرة"
                    className="w-full p-3 border border-[var(--border-hairline)] bg-[var(--bg-primary)] text-xs outline-none focus:border-[var(--ink-primary)]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                    Subdomain Slug *
                  </label>
                  <div className="flex items-center border border-[var(--border-hairline)] bg-[var(--bg-primary)]">
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                      placeholder="testbrand"
                      className="flex-1 p-3 bg-transparent font-mono text-xs outline-none"
                      required
                    />
                    <span className="px-3 font-mono text-[11px] text-[var(--ink-secondary)] border-s border-[var(--border-hairline)]">
                      .localhost:3000
                    </span>
                  </div>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] mb-2">
                    Primary Brand Accent Color
                  </label>
                  <div className="flex items-center gap-3">
                    {COLOR_PRESETS.map((c) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setPrimaryColor(c)}
                        className={`w-9 h-9 border cursor-pointer ${
                          primaryColor === c
                            ? "border-[var(--ink-primary)] ring-2 ring-[var(--ink-primary)]"
                            : "border-[var(--border-hairline)]"
                        }`}
                        style={{ backgroundColor: c }}
                        aria-label={`Select color ${c}`}
                      />
                    ))}
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-9 h-9 border border-[var(--border-hairline)] bg-transparent cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                    Store Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as "EGP" | "SAR" | "AED" | "USD")}
                    className="w-full p-3 border border-[var(--border-hairline)] bg-[var(--bg-primary)] font-mono text-xs outline-none"
                  >
                    <option value="EGP">EGP — Egyptian Pound</option>
                    <option value="SAR">SAR — Saudi Riyal</option>
                    <option value="AED">AED — UAE Dirham</option>
                    <option value="USD">USD — US Dollar</option>
                  </select>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                    Logo URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full p-3 border border-[var(--border-hairline)] bg-[var(--bg-primary)] font-mono text-xs outline-none focus:border-[var(--ink-primary)]"
                  />
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                    Owner Full Name *
                  </label>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Ahmed Abdelfatah"
                    className="w-full p-3 border border-[var(--border-hairline)] bg-[var(--bg-primary)] font-mono text-xs outline-none focus:border-[var(--ink-primary)]"
                    required
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                    Admin Email *
                  </label>
                  <input
                    type="email"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    placeholder="founder@yourbrand.eg"
                    className="w-full p-3 border border-[var(--border-hairline)] bg-[var(--bg-primary)] font-mono text-xs outline-none focus:border-[var(--ink-primary)]"
                    required
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                    Admin Password (min 6 chars) *
                  </label>
                  <input
                    type="password"
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full p-3 border border-[var(--border-hairline)] bg-[var(--bg-primary)] font-mono text-xs outline-none focus:border-[var(--ink-primary)]"
                    required
                  />
                </div>
              </>
            )}

            <div className="pt-4 flex items-center justify-between gap-3 border-t border-[var(--border-hairline)]">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((step - 1) as 1 | 2)}
                  className="px-4 py-3 border border-[var(--border-hairline)] font-mono text-xs uppercase flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>BACK</span>
                </button>
              ) : (
                <Link
                  href="/"
                  className="px-4 py-3 font-mono text-xs uppercase text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  CANCEL
                </Link>
              )}

              {step < 3 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-6 py-3 bg-[var(--ink-primary)] text-[var(--bg-primary)] font-mono text-xs uppercase tracking-widest flex items-center gap-2 cursor-pointer"
                >
                  <span>CONTINUE</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-3 bg-[var(--accent)] text-white font-mono text-xs uppercase tracking-widest flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>PROVISION STORE</span>
                </button>
              )}
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
