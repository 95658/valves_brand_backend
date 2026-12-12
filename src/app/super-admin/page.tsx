"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { KpiCard } from "@/components/admin/KpiCard";
import { ExternalLink, Search, Shield } from "lucide-react";

interface TenantRow {
  id: string;
  name: string;
  slug: string;
  currency: string;
  primaryColor: string;
  plan: "FREE" | "STARTER" | "PRO";
  subscriptionStatus: "ACTIVE" | "PAST_DUE" | "SUSPENDED";
  ordersCount: number;
  productsCount: number;
  monthlyPriceEgp: number;
}

export default function SuperAdminPage() {
  const [loading, setLoading] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [search, setSearch] = useState("");
  const [kpis, setKpis] = useState({
    totalTenants: 0,
    activeSubscriptions: 0,
    estimatedMrrEgp: 0,
  });
  const [tenants, setTenants] = useState<TenantRow[]>([]);

  const fetchTenants = async (q = search) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/super-admin/tenants?search=${encodeURIComponent(q)}`);
      if (res.status === 401 || res.status === 403) {
        setNeedsAuth(true);
        return;
      }
      if (res.ok) {
        const json = await res.json();
        setKpis(json.kpis);
        setTenants(json.tenants);
        setNeedsAuth(false);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTenants("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    const res = await fetch("/api/admin/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setLoginError(err.error || "Invalid credentials");
      return;
    }
    await fetchTenants("");
  };

  const updateTenant = async (
    tenantId: string,
    patch: { plan?: TenantRow["plan"]; subscriptionStatus?: TenantRow["subscriptionStatus"] }
  ) => {
    const res = await fetch("/api/super-admin/tenants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantId, ...patch }),
    });
    if (res.ok) {
      await fetchTenants(search);
    }
  };

  if (needsAuth) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--ink-primary)] flex items-center justify-center p-6">
        <div className="w-full max-w-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="w-5 h-5 text-[var(--accent)]" />
            <h1 className="font-heading font-extrabold uppercase text-base">
              PLATFORM SUPER ADMIN
            </h1>
          </div>
          {loginError && (
            <div className="mb-4 p-2.5 border border-[var(--status-danger)] text-[var(--status-danger)] font-mono text-xs">
              {loginError}
            </div>
          )}
          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@platform.com"
              className="w-full p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-primary)] font-mono text-xs"
              required
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-primary)] font-mono text-xs"
              required
            />
            <button
              type="submit"
              className="w-full py-3 bg-[var(--ink-primary)] text-[var(--bg-primary)] font-mono text-xs uppercase tracking-widest cursor-pointer"
            >
              SIGN IN AS SUPER ADMIN
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--ink-primary)]">
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Shield className="w-4 h-4 text-[var(--accent)]" />
          <span className="font-heading font-extrabold uppercase tracking-wider text-sm">
            VALVES CLOUD // SUPER ADMIN
          </span>
        </div>
        <Link
          href="/"
          className="font-mono text-xs uppercase text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          ← SAAS HOME
        </Link>
      </header>

      <main className="max-w-7xl mx-auto p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard label="TOTAL TENANTS" value={kpis.totalTenants} />
          <KpiCard label="ACTIVE SUBSCRIPTIONS" value={kpis.activeSubscriptions} />
          <KpiCard label="ESTIMATED MRR" value={kpis.estimatedMrrEgp} isCurrency />
        </div>

        <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 start-3 text-[var(--ink-secondary)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                fetchTenants(e.target.value);
              }}
              placeholder="Search tenant name or slug..."
              className="w-full ps-9 pe-3 py-2 border border-[var(--border-hairline)] bg-[var(--bg-primary)] font-mono text-xs outline-none"
            />
          </div>
          <Link
            href="/onboarding"
            className="px-4 py-2 bg-[var(--ink-primary)] text-[var(--bg-primary)] font-mono text-xs uppercase tracking-wider"
          >
            + NEW TENANT
          </Link>
        </div>

        <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] overflow-x-auto">
          <table className="w-full text-start font-mono text-xs tabular-nums">
            <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-hairline)] text-[10px] uppercase text-[var(--ink-secondary)]">
              <tr>
                <th className="py-3 px-4">Tenant</th>
                <th className="py-3 px-3">Slug</th>
                <th className="py-3 px-3">Currency</th>
                <th className="py-3 px-3">Products / Orders</th>
                <th className="py-3 px-3">Plan</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-end">Preview</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[var(--ink-secondary)]">
                    LOADING TENANTS...
                  </td>
                </tr>
              ) : (
                tenants.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 px-4 font-bold">
                      <span
                        className="inline-block w-2.5 h-2.5 me-2 align-middle"
                        style={{ backgroundColor: t.primaryColor }}
                      />
                      {t.name}
                    </td>
                    <td className="py-3 px-3 text-[var(--ink-secondary)]">{t.slug}</td>
                    <td className="py-3 px-3">{t.currency}</td>
                    <td className="py-3 px-3">
                      {t.productsCount} / {t.ordersCount}
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={t.plan}
                        onChange={(e) =>
                          updateTenant(t.id, { plan: e.target.value as TenantRow["plan"] })
                        }
                        className="bg-[var(--bg-primary)] border border-[var(--border-hairline)] px-2 py-1"
                      >
                        <option value="FREE">FREE</option>
                        <option value="STARTER">STARTER</option>
                        <option value="PRO">PRO</option>
                      </select>
                    </td>
                    <td className="py-3 px-3">
                      <button
                        onClick={() =>
                          updateTenant(t.id, {
                            subscriptionStatus:
                              t.subscriptionStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                          })
                        }
                        className={`px-2 py-1 border text-[10px] uppercase cursor-pointer ${
                          t.subscriptionStatus === "ACTIVE"
                            ? "border-[var(--status-success)] text-[var(--status-success)]"
                            : "border-[var(--status-danger)] text-[var(--status-danger)]"
                        }`}
                      >
                        {t.subscriptionStatus}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-end">
                      <Link
                        href={`/?tenant=${t.slug}`}
                        className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                      >
                        <span>STOREFRONT</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
