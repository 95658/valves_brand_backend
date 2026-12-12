"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ShoppingBag, Menu, X, Sun, Moon, Search } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { ValveLogo } from "@/components/ValveLogo";

interface NavbarProps {
  cartCount: number;
  onOpenCart: () => void;
  onOpenSizeGuide: () => void;
  onScrollToCollection: () => void;
  onScrollToMaterials: () => void;
  onOpenSearch?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  cartCount,
  onOpenCart,
  onOpenSizeGuide,
  onScrollToCollection,
  onScrollToMaterials,
  onOpenSearch,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const { tenant, lang, toggleTheme, toggleLang, isDark, isRTL, t } = useStore();

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b border-[var(--border-hairline)] text-[var(--ink-primary)] transition-all duration-200 ${
        isScrolled
          ? "bg-[var(--bg-primary)]/95 backdrop-blur-md shadow-sm"
          : "bg-[var(--bg-primary)]/90 backdrop-blur-sm"
      }`}
    >
      {/* Top Ticker Bar */}
      <div className="text-xs py-1.5 px-4 text-center border-b border-[var(--border-hairline)] bg-[var(--bg-secondary)] text-[var(--ink-secondary)] flex items-center justify-center gap-3 transition-colors">
        <span className="inline-block w-1.5 h-1.5 bg-[var(--accent)] shrink-0" aria-hidden="true" />
        <span className="tracking-[0.18em] font-mono uppercase text-[10px] font-medium truncate">
          {t("nav.ticker")}
        </span>
      </div>

      {/* 3-Zone Sticky Navigation */}
      <nav
        aria-label="Primary"
        className="max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 h-18 sm:h-20 flex items-center justify-between gap-4"
      >
        {/* Mobile menu trigger */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
          aria-label={mobileMenuOpen ? "Close Navigation" : "Open Navigation"}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>

        {/* ZONE 1: Brand Monogram & Wordmark */}
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-[var(--ink-primary)] group-hover:scale-105 transition-transform">
            <ValveLogo className="w-full h-full" />
          </div>
          <span className="font-heading font-extrabold tracking-[0.25em] text-lg sm:text-2xl uppercase leading-none select-none">
            {isRTL ? tenant.brandNameAr : tenant.brandName}
          </span>
        </Link>

        {/* ZONE 2: Concise Links */}
        <div className="hidden md:flex items-center gap-8 lg:gap-10">
          <button
            onClick={onScrollToCollection}
            className="text-xs tracking-[0.2em] font-mono uppercase text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border-b border-transparent hover:border-[var(--accent)] pb-1 transition-all cursor-pointer"
          >
            {t("nav.collection")}
          </button>
          <button
            onClick={onScrollToMaterials}
            className="text-xs tracking-[0.2em] font-mono uppercase text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border-b border-transparent hover:border-[var(--accent)] pb-1 transition-all cursor-pointer"
          >
            {t("nav.materials")}
          </button>
          <button
            onClick={onOpenSizeGuide}
            className="text-xs tracking-[0.2em] font-mono uppercase text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border-b border-transparent hover:border-[var(--accent)] pb-1 transition-all cursor-pointer"
          >
            {t("nav.sizeGuide")}
          </button>
        </div>

        {/* ZONE 3: Search, Bilingual Switcher, Theme Toggle, Shopping Bag */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {onOpenSearch && (
            <button
              onClick={onOpenSearch}
              className="min-w-[40px] min-h-[40px] px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-secondary)] hover:border-[var(--ink-primary)] text-[var(--ink-primary)] transition flex items-center justify-center gap-1.5 cursor-pointer"
              title="Search Collection (Cmd+K)"
              aria-label="Search Collection"
            >
              <Search size={15} aria-hidden="true" />
              <span className="hidden xl:inline text-[10px] font-mono text-[var(--ink-secondary)]">⌘K</span>
            </button>
          )}

          <button
            onClick={toggleLang}
            className="min-w-[40px] min-h-[40px] px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-secondary)] hover:border-[var(--ink-primary)] text-[var(--ink-primary)] text-xs font-mono uppercase transition flex items-center justify-center cursor-pointer"
            title="Switch Language: AR / EN"
            aria-label={lang === "en" ? "Switch to Arabic" : "Switch to English"}
          >
            <span className="font-bold text-[11px] tracking-wider">
              {lang === "en" ? "AR" : "EN"}
            </span>
          </button>

          <button
            onClick={toggleTheme}
            className="min-w-[40px] min-h-[40px] px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-secondary)] hover:border-[var(--ink-primary)] text-[var(--ink-primary)] transition flex items-center justify-center cursor-pointer"
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {isDark ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
          </button>

          <button
            onClick={onOpenCart}
            className="relative p-2 sm:px-3 sm:py-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-secondary)] text-[var(--ink-primary)] flex items-center gap-2 transition"
            aria-label="View Shopping Bag"
          >
            <ShoppingBag size={16} />
            <span className="hidden sm:inline text-xs font-mono tracking-wider uppercase">
              {t("nav.cart")}
            </span>
            {cartCount > 0 && (
              <span className="px-1.5 py-0.2 text-[10px] font-mono font-bold bg-[var(--ink-primary)] text-[var(--bg-primary)]">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer Menu (No Admin Button) */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-6 py-6 space-y-4 animate-in slide-in-from-top">
          <button
            onClick={() => {
              onScrollToCollection();
              setMobileMenuOpen(false);
            }}
            className="block w-full text-left rtl:text-right text-xs font-mono tracking-[0.2em] uppercase py-2 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition"
          >
            {t("nav.collection")}
          </button>
          <button
            onClick={() => {
              onScrollToMaterials();
              setMobileMenuOpen(false);
            }}
            className="block w-full text-left rtl:text-right text-xs font-mono tracking-[0.2em] uppercase py-2 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition"
          >
            {t("nav.materials")}
          </button>
          <button
            onClick={() => {
              onOpenSizeGuide();
              setMobileMenuOpen(false);
            }}
            className="block w-full text-left rtl:text-right text-xs font-mono tracking-[0.2em] uppercase py-2 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition"
          >
            {t("nav.sizeGuide")}
          </button>
        </div>
      )}
    </header>
  );
};

export default Navbar;
