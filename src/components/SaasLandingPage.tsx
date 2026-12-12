"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowLeft, Check, Layers, ShieldCheck, Smartphone, Zap } from "lucide-react";

export function SaasLandingPage() {
  const [lang, setLang] = useState<"en" | "ar">("en");
  const isRTL = lang === "ar";

  const tiers = [
    {
      name: "FREE",
      price: "0 EGP",
      period: isRTL ? "/ شهرياً" : "/ month",
      desc: isRTL ? "لإطلاق أول دروب لبراندك" : "Launch your first seasonal drop",
      features: [
        isRTL ? "حتى 15 منتج" : "Up to 15 products",
        isRTL ? "50 طلب شهرياً" : "50 orders / month",
        isRTL ? "متجر ويب ثنائي اللغة + لوحة ERP" : "Bilingual Storefront + ERP",
      ],
      highlighted: false,
    },
    {
      name: "STARTER",
      price: "950 EGP",
      period: isRTL ? "/ شهرياً" : "/ month",
      desc: isRTL ? "للبراندات النامية في مصر والخليج" : "For growing apparel labels",
      features: [
        isRTL ? "حتى 100 منتج" : "Up to 100 products",
        isRTL ? "500 طلب شهرياً" : "500 orders / month",
        isRTL ? "دومين مخصص + كوبونات + تقارير P&L" : "Custom domain + Coupons + P&L",
      ],
      highlighted: true,
    },
    {
      name: "PRO",
      price: "2,400 EGP",
      period: isRTL ? "/ شهرياً" : "/ month",
      desc: isRTL ? "للمتاجر الكبرى وتطبيقات الموبايل" : "Unlimited scale & mobile API",
      features: [
        isRTL ? "منتجات وطلبات غير محدودة" : "Unlimited products & orders",
        isRTL ? "ربط تطبيق Flutter مباشر" : "Flutter Mobile API access",
        isRTL ? "صلاحيات فريق متعددة" : "Multi-role ERP team access",
      ],
      highlighted: false,
    },
  ];

  return (
    <div dir={isRTL ? "rtl" : "ltr"} className="min-h-screen overflow-x-hidden bg-[var(--bg-primary)] text-[var(--ink-primary)]">
      {/* Header */}
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/95 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="w-2.5 h-2.5 bg-[var(--accent)] shrink-0" aria-hidden="true" />
            <span className="font-heading font-extrabold tracking-[0.12em] sm:tracking-[0.2em] text-sm sm:text-lg uppercase whitespace-nowrap">
              {isRTL ? "فالفز كلاود" : "VALVES CLOUD"}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "ar" : "en")}
              aria-label={lang === "en" ? "Switch to Arabic" : "Switch to English"}
              className="h-9 sm:h-10 px-2.5 sm:px-3 border border-[var(--border-hairline)] bg-[var(--bg-primary)] font-mono text-xs uppercase inline-flex items-center justify-center cursor-pointer hover:border-[var(--ink-primary)] transition"
            >
              {lang === "en" ? "AR" : "EN"}
            </button>
            <Link
              href="/?tenant=valves"
              className="hidden sm:inline-flex h-10 px-4 border border-[var(--border-hairline)] font-mono text-xs uppercase tracking-wider items-center justify-center hover:border-[var(--ink-primary)] transition"
            >
              {isRTL ? "معاينة متجر VALVES" : "LIVE DEMO: VALVES"}
            </Link>
            <Link
              href="/onboarding"
              className="h-9 sm:h-10 px-3 sm:px-5 bg-[var(--ink-primary)] text-[var(--bg-primary)] font-mono text-[10px] sm:text-xs uppercase tracking-wider sm:tracking-widest inline-flex items-center justify-center hover:opacity-90 transition whitespace-nowrap"
            >
              {isRTL ? "أطلق براندك" : "LAUNCH BRAND"}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 md:pt-36 pb-16 md:pb-24 border-b border-[var(--border-hairline)]">
        <div className="max-w-4xl">
          <div className="inline-flex max-w-full flex-wrap items-center gap-2 px-3 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] mb-6 font-mono text-[10px] uppercase tracking-[0.15em] sm:tracking-[0.2em] text-[var(--accent)]">
            <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isRTL ? "منصة التجارة المعمارية لبراندات الملابس" : "ARCHITECTURAL COMMERCE OS FOR APPAREL BRANDS"}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-heading font-extrabold uppercase tracking-tight leading-[1.08] max-w-4xl mb-6 break-words">
            {isRTL
              ? "أطلق براند الملابس الخاص بك مع متجر، تطبيق موبايل، ونظام ERP متكامل."
              : "LAUNCH YOUR CLOTHING LABEL WITH STOREFRONT, MOBILE API & ERP."}
          </h1>
          <p className="max-w-2xl text-base md:text-lg text-[var(--ink-secondary)] font-light leading-relaxed mb-10">
            {isRTL
              ? "بنية تحتية متعددة المستأجرين مصممة لبراندات الستريتوير والأزياء في مصر والشرق الأوسط: إدارة مخزون بالمقاس واللون، الدفع عند الاستلام، وتقارير أرباح حقيقية."
              : "Multi-tenant infrastructure engineered for streetwear and contemporary apparel brands: SKU-level inventory, COD settlement tracking, bilingual AR/EN storefronts, and Flutter mobile APIs."}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/onboarding"
              className="h-12 px-7 bg-[var(--ink-primary)] text-[var(--bg-primary)] font-mono text-xs uppercase tracking-[0.2em] inline-flex items-center justify-center gap-2 hover:opacity-90 transition"
            >
              <span>{isRTL ? "ابدأ الآن مجاناً" : "LAUNCH YOUR BRAND"}</span>
              {isRTL ? (
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
            </Link>
            <Link
              href="/?tenant=valves"
              className="h-12 px-6 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono text-xs uppercase tracking-[0.15em] inline-flex items-center justify-center hover:border-[var(--ink-primary)] transition"
            >
              {isRTL ? "تصفح متجر VALVES" : "EXPLORE TENANT #1 (VALVES)"}
            </Link>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 border-b border-[var(--border-hairline)] grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
          <Layers className="w-5 h-5 text-[var(--accent)] mb-4" aria-hidden="true" />
          <h3 className="font-heading font-bold uppercase text-sm mb-2">
            {isRTL ? "عزل كامل لكل براند" : "TENANT-ISOLATED DATA & THEME"}
          </h3>
          <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
            {isRTL
              ? "دومين فرعي مستقل وهوية بصرية مخصصة لكل علامة تجارية مع عزل تام في قاعدة البيانات."
              : "Dedicated subdomain routing, custom brand colors, currency, and strict tenantId isolation across every query."}
          </p>
        </div>
        <div className="p-6 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
          <ShieldCheck className="w-5 h-5 text-[var(--accent)] mb-4" aria-hidden="true" />
          <h3 className="font-heading font-bold uppercase text-sm mb-2">
            {isRTL ? "نظام ERP وتسوية COD" : "BUILT-IN APPAREL ERP & COD"}
          </h3>
          <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
            {isRTL
              ? "حركات مخزون ذرية، فواتير، مصاريف، وتتبع تحصيل شركات الشحن."
              : "Atomic stock movements, courier COD settlement tracking, P&L statements, and role-based team access."}
          </p>
        </div>
        <div className="p-6 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
          <Smartphone className="w-5 h-5 text-[var(--accent)] mb-4" aria-hidden="true" />
          <h3 className="font-heading font-bold uppercase text-sm mb-2">
            {isRTL ? "تطبيق موبايل جاهز" : "FLUTTER MOBILE API READY"}
          </h3>
          <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
            {isRTL
              ? "واجهات REST متكاملة لربط تطبيقات iOS و Android مباشرة بكل متجر."
              : "Production REST endpoints under /api/store/* ready for your brand's Flutter iOS & Android app."}
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
        <div className="mb-12">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--accent)] block mb-2">
            {isRTL ? "خطط الاشتراك" : "TRANSPARENT SAAS TIERS"}
          </span>
          <h2 className="font-heading font-extrabold text-3xl uppercase">
            {isRTL ? "اختر الخطة المناسبة لبراندك" : "SCALE AT YOUR OWN PACE"}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={`p-6 border bg-[var(--bg-elevated)] flex flex-col justify-between ${
                tier.highlighted
                  ? "border-[var(--accent)] ring-1 ring-[var(--accent)]"
                  : "border-[var(--border-hairline)]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="font-mono text-xs font-bold uppercase tracking-widest">
                    {tier.name}
                  </span>
                  {tier.highlighted && (
                    <span className="px-2 py-0.5 bg-[var(--accent)] text-white font-mono text-[9px] uppercase">
                      {isRTL ? "الأكثر طلباً" : "POPULAR"}
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-1 mb-2">
                  <span className="font-heading font-extrabold text-3xl tabular-nums">
                    {tier.price}
                  </span>
                  <span className="font-mono text-xs text-[var(--ink-secondary)]">
                    {tier.period}
                  </span>
                </div>
                <p className="text-sm text-[var(--ink-secondary)] mb-6">{tier.desc}</p>
                <ul className="space-y-2.5 mb-8">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-xs font-mono">
                      <Check className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/onboarding"
                className={`h-11 w-full inline-flex items-center justify-center font-mono text-xs uppercase tracking-widest border transition ${
                  tier.highlighted
                    ? "bg-[var(--ink-primary)] text-[var(--bg-primary)] border-[var(--ink-primary)]"
                    : "border-[var(--border-hairline)] hover:border-[var(--ink-primary)]"
                }`}
              >
                {isRTL ? "ابدأ الآن" : "START WITH " + tier.name}
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
