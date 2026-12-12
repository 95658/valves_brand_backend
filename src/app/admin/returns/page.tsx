"use client";

import React, { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ReturnStatus } from "@prisma/client";
import { Check, RefreshCw, X } from "lucide-react";

interface ReturnRow {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  type: "EXCHANGE" | "RETURN";
  reason: string;
  requestedVariantLabel?: string;
  status: ReturnStatus;
  shippingFee: number;
  createdAt: string;
}

export default function AdminReturnsPage() {
  const [returns, setReturns] = useState<ReturnRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);

  const fetchReturns = async (status = statusFilter) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/returns?status=${status}`);
      if (res.ok) {
        const json = await res.json();
        setReturns(json.returns || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReturns(statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleUpdateStatus = async (returnId: string, status: ReturnStatus) => {
    const res = await fetch("/api/admin/returns", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnId, status }),
    });
    if (res.ok) {
      await fetchReturns(statusFilter);
    }
  };

  return (
    <AdminShell
      title="RETURNS & EXCHANGES"
      subtitle="SELF-SERVE EXCHANGE RESERVATIONS & STOCK RESTORATION"
    >
      <div className="bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-4 mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 font-mono text-xs">
          {["ALL", "PENDING", "APPROVED", "COMPLETED", "REJECTED"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 border uppercase cursor-pointer ${
                statusFilter === st
                  ? "bg-[var(--ink-primary)] text-[var(--bg-primary)] border-[var(--ink-primary)] font-bold"
                  : "border-[var(--border-hairline)] text-[var(--ink-secondary)]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <button
          onClick={() => fetchReturns(statusFilter)}
          className="px-3 py-1.5 border border-[var(--border-hairline)] font-mono text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>REFRESH</span>
        </button>
      </div>

      <div className="bg-[var(--bg-elevated)] border border-[var(--border-hairline)] overflow-x-auto">
        <table className="w-full text-start font-mono text-xs tabular-nums">
          <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-hairline)] text-[10px] uppercase text-[var(--ink-secondary)]">
            <tr>
              <th className="py-3 px-4">Order #</th>
              <th className="py-3 px-3">Customer</th>
              <th className="py-3 px-3">Type</th>
              <th className="py-3 px-3">Replacement / Reason</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-4 text-end">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[var(--ink-secondary)]">
                  LOADING RETURN REQUESTS...
                </td>
              </tr>
            ) : returns.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[var(--ink-secondary)]">
                  NO RETURN OR EXCHANGE REQUESTS FOUND
                </td>
              </tr>
            ) : (
              returns.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-4 font-bold">#{r.orderNumber}</td>
                  <td className="py-3 px-3">
                    <div>{r.customerName}</div>
                    <div className="text-[10px] text-[var(--ink-secondary)]">{r.customerPhone}</div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 border border-[var(--border-hairline)] text-[10px] font-bold">
                      {r.type}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    {r.requestedVariantLabel && (
                      <div className="font-bold text-[var(--accent)]">
                        → {r.requestedVariantLabel}
                      </div>
                    )}
                    <div className="text-[11px] text-[var(--ink-secondary)]">{r.reason}</div>
                  </td>
                  <td className="py-3 px-3 font-bold">{r.status}</td>
                  <td className="py-3 px-4 text-end">
                    <div className="inline-flex items-center gap-2">
                      {r.status === ReturnStatus.PENDING && (
                        <>
                          <button
                            onClick={() => handleUpdateStatus(r.id, ReturnStatus.APPROVED)}
                            className="px-2.5 py-1 bg-[var(--ink-primary)] text-[var(--bg-primary)] text-[10px] uppercase flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            <span>APPROVE & RESERVE</span>
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(r.id, ReturnStatus.REJECTED)}
                            className="px-2 py-1 border border-[var(--status-danger)] text-[var(--status-danger)] text-[10px] uppercase flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                            <span>REJECT</span>
                          </button>
                        </>
                      )}
                      {r.status === ReturnStatus.APPROVED && (
                        <button
                          onClick={() => handleUpdateStatus(r.id, ReturnStatus.COMPLETED)}
                          className="px-2.5 py-1 bg-[var(--status-success)] text-white text-[10px] uppercase cursor-pointer"
                        >
                          MARK COMPLETED (RESTOCK)
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
