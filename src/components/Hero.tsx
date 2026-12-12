"use client";

import React, { useState } from "react";
import { ArrowDown, Sparkles, Plus, ShoppingBag } from "lucide-react";
import { useStore } from "@/context/StoreContext";

interface HeroProps {
  onExplore: () => void;
  onSelectProductById?: (id: string) => void;
}

export const Hero: React.FC<HeroProps> = ({ onExplore, onSelectProductById }) => {
  const { isDark, t, lang } = useStore();
  const [activeHotspot, setActiveHotspot] = useState<string | null>(null);

  return (
    <section className="relative min-h-[85vh] sm:min-h-[90vh] flex items-center justify-center overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-primary)]">
      {/* Full-Bleed Editorial Campaign Backdrop */}
      <div className="absolute inset-0 z-0">
        <img
          src="https://images.unsplash.com/photo-1509967419530-da38b4704bc6?auto=format&fit=crop&w=2200&q=85"
          alt="VALVES Architectural Streetwear Editorial"
          className={`w-full h-full object-cover object-center transition-all duration-1000 ${
            isDark ? "opacity-35 brightness-95" : "opacity-30 contrast-105"
          }`}
        />
        {/* Atmospheric Gradient driven by semantic surface token */}
        <div
          className="absolute inset-0 z-10 transition-colors bg-gradient-to-t from-[var(--bg-primary)] via-[var(--bg-primary)]/75 to-[var(--bg-primary)]/40"
        />
      </div>

      {/* Interactive Editorial Hotspot 1 (Hoodie) */}
      <div className="absolute top-[38%] start-[24%] sm:start-[28%] z-20 hidden md:block">
        <div className="relative group">
          <button
            onClick={() => onSelectProductById?.("v-stw-01")}
            className="w-8 h-8 bg-[var(--bg-primary)]/90 border border-[var(--ink-primary)] flex items-center justify-center text-[var(--ink-primary)] shadow-lg hover:scale-110 transition-transform cursor-pointer"
            aria-label="Shop Kinetic Oversized Hoodie"
          >
            <span className="w-2 h-2 bg-[var(--accent)] animate-ping absolute" aria-hidden="true" />
            <Plus className="w-3.5 h-3.5 relative z-10" aria-hidden="true" />
          </button>
          <div className="absolute start-10 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity bg-[var(--bg-elevated)]/95 backdrop-blur-md px-3 py-1.5 border border-[var(--border-hairline)] text-[10px] font-mono whitespace-nowrap shadow-xl pointer-events-none">
            <div className="font-bold uppercase text-[var(--ink-primary)]">KINETIC OVERSIZED HOODIE</div>
            <div className="text-[var(--accent)] tabular-nums">460 GSM · 1,850 EGP</div>
          </div>
        </div>
      </div>

      {/* Interactive Editorial Hotspot 2 (Cargo) */}
      <div className="absolute top-[68%] end-[26%] sm:end-[32%] z-20 hidden md:block">
        <div className="relative group">
          <button
            onClick={() => onSelectProductById?.("v-stw-02")}
            className="w-8 h-8 bg-[var(--bg-primary)]/90 border border-[var(--ink-primary)] flex items-center justify-center text-[var(--ink-primary)] shadow-lg hover:scale-110 transition-transform cursor-pointer"
            aria-label="Shop Valve Modular Cargo Pant"
          >
            <span className="w-2 h-2 bg-[var(--accent)] animate-ping absolute" aria-hidden="true" />
            <Plus className="w-3.5 h-3.5 relative z-10" aria-hidden="true" />
          </button>
          <div className="absolute end-10 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity bg-[var(--bg-elevated)]/95 backdrop-blur-md px-3 py-1.5 border border-[var(--border-hairline)] text-[10px] font-mono whitespace-nowrap shadow-xl pointer-events-none">
            <div className="font-bold uppercase text-[var(--ink-primary)]">VALVE MODULAR CARGO</div>
            <div className="text-[var(--accent)] tabular-nums">320 GSM RIPSTOP · 2,100 EGP</div>
          </div>
        </div>
      </div>

      {/* Central Editorial Content */}
      <div className="relative z-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 md:pt-36 pb-20 text-center flex flex-col items-center">
        {/* Release Metadata Tag */}
        <div className="inline-flex items-center gap-2 px-3 py-1 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/90 backdrop-blur-sm mb-8">
          <span className="w-1.5 h-1.5 bg-[var(--accent)]" aria-hidden="true" />
          <span className="text-[10px] font-mono tracking-[0.25em] text-[var(--ink-secondary)] uppercase">
            {t("hero.tag")}
          </span>
        </div>

        {/* ONE Bold Architectural Headline */}
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heading font-extrabold uppercase tracking-tight leading-[1.08] max-w-4xl text-[var(--ink-primary)] mb-6 select-none">
          {t("hero.title1")}
        </h1>

        {/* 1-Sentence Subtitle about 460 GSM Egyptian cotton */}
        <p className="max-w-2xl text-base md:text-lg font-light text-[var(--ink-secondary)] leading-relaxed mb-10">
          {t("hero.subtitle")}
        </p>

        {/* CTA Stack */}
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <button
            onClick={onExplore}
            className="group h-12 px-8 bg-[var(--ink-primary)] text-[var(--bg-primary)] font-mono text-xs uppercase tracking-[0.25em] border border-[var(--ink-primary)] hover:bg-transparent hover:text-[var(--ink-primary)] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{t("hero.cta")}</span>
            <ArrowDown className="w-4 h-4 group-hover:translate-y-0.5 transition-transform" aria-hidden="true" />
          </button>

          <a
            href="#materials"
            className="h-12 px-6 text-xs font-mono uppercase tracking-[0.2em] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors border border-transparent hover:border-[var(--border-hairline)] inline-flex items-center justify-center"
          >
            {lang === "ar" ? "معمل الأقمشة (460 GSM) ←" : "460 GSM FABRIC LAB →"}
          </a>
        </div>
      </div>

      {/* Minimalist Bottom Hairline Coordinates */}
      <div className="absolute bottom-4 left-6 right-6 z-20 hidden md:flex justify-between items-center text-[10px] font-mono text-[var(--ink-secondary)] uppercase tracking-[0.2em] pointer-events-none opacity-60">
        <span>VALVES · ATELIER 01</span>
        <span>CAIRO 30°02&apos;N 31°14&apos;E</span>
        <span>460 GSM EGYPTIAN HEAVYWEIGHT</span>
      </div>
    </section>
  );
};

export default Hero;
