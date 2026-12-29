"use client";

import React, { useId, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Download,
  ExternalLink,
  Printer,
  Search,
  Trash2,
  Volume2,
} from "lucide-react";
import type {
  AgentsResponse,
  CustomerRecord,
  DashboardStats,
  ForecastData,
  GstReport,
  LedgerEntry,
  VoiceStage,
} from "@/lib/types";
import { formatINR } from "@/lib/api";
import { AgentControlPlane } from "./AgentControlPlane";
import { EnterprisePanel } from "./EnterprisePanel";
import { SarvamSuitePanel } from "./SarvamSuitePanel";

export type AppTab = "khata" | "udhari" | "gst" | "forecast" | "agents" | "engine" | "sarvam";

function csvCell(value: unknown): string {
  let str = String(value ?? "");
  if (/^[\s\t\r]*[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

interface BentoTabsProps {
  activeTab: AppTab;
  isLoading?: boolean;
  syncVersion?: number;
  stats: DashboardStats | null;
  entries: LedgerEntry[];
  customers: CustomerRecord[];
  gst: GstReport | null;
  forecast: ForecastData | null;
  agentsData: AgentsResponse | null;
  lastVoiceReply: string;
  stage: VoiceStage;
  briefingLoading?: boolean;
  busyCustomerId?: number | null;
  busyAgentLogId?: number | null;
  busyAgentSlug?: string | null;
  onDeleteEntry: (id: number) => void;
  onSettleCustomer: (id: number) => void;
  onRemindCustomer: (id: number) => void;
  onViewInvoice: (entryId: number) => void;
  onMorningBriefing: () => void;
  onApproveAgent: (logId: number) => void;
  onRejectAgent: (logId: number) => void;
  onToggleAgent: (slug: string, nextStatus: "active" | "paused") => void;
  onTriggerHeartbeat: (slug: string) => void;
  onResetAgentBudget: (slug: string, currentCap: number) => void;
  initialSarvamMode?: "eval" | "studio" | "scam" | "translate" | "payouts" | "drama" | "debate" | "whatsapp" | "roz" | "sync";
  onSpeakToAvatar?: (
    text: string,
    opts?: { personaId?: string; mood?: "happy" | "neutral" | "thinking" | "alert"; gesture?: "namaste" | "ok" | "think" | "wave" }
  ) => void;
}

export function BentoTabs({
  activeTab,
  isLoading = false,
  syncVersion = 0,
  stats,
  entries,
  customers,
  gst,
  forecast,
  agentsData,
  briefingLoading = false,
  busyCustomerId = null,
  busyAgentLogId = null,
  busyAgentSlug = null,
  onDeleteEntry,
  onSettleCustomer,
  onRemindCustomer,
  onViewInvoice,
  onMorningBriefing,
  onApproveAgent,
  onRejectAgent,
  onToggleAgent,
  onTriggerHeartbeat,
  onResetAgentBudget,
  initialSarvamMode,
  onSpeakToAvatar,
}: BentoTabsProps) {
  const [entrySearch, setEntrySearch] = useState("");
  const [entryTypeFilter, setEntryTypeFilter] = useState<string>("all");
  const searchInputId = useId();

  const filteredEntries = useMemo(() => {
    const q = entrySearch.trim().toLowerCase();
    return entries.filter((e) => {
      if (entryTypeFilter !== "all" && e.entry_type !== entryTypeFilter) return false;
      if (!q) return true;
      return (
        e.customer_name.toLowerCase().includes(q) ||
        e.item_description.toLowerCase().includes(q) ||
        e.entry_type.toLowerCase().includes(q) ||
        e.hsn_code.includes(q) ||
        String(Math.round(e.total_amount)).includes(q)
      );
    });
  }, [entries, entrySearch, entryTypeFilter]);

  const exportGstJson = () => {
    const payload = {
      filing_period: gst?.filing_period || new Date().toISOString().slice(0, 7),
      generated_at: new Date().toISOString(),
      summary: {
        output_gst_inr: gst?.output_gst || 0,
        input_itc_inr: gst?.input_itc || 0,
        net_payable_inr: gst?.net_payable || 0,
        estimated_ca_savings_inr: gst?.estimated_ca_savings || 0,
      },
      hsn_register: (gst?.transactions || []).map((t) => ({
        id: t.id,
        party: t.customer_name,
        type: t.type,
        hsn_code: t.hsn_code,
        gst_rate: t.gst_rate,
        amount_inr: t.amount,
        tax_inr: t.tax_amount,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `voicekhata-gstr3b-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const debtors = useMemo(
    () => customers.filter((c) => c.total_due > 0),
    [customers]
  );

  const exportCsv = () => {
    const header =
      [
        "ID",
        "Customer",
        "Item",
        "Type",
        "Mode",
        "HSN",
        "GST%",
        "Total",
        "Paid",
        "Due",
        "VoiceText",
        "CreatedAt",
      ]
        .map(csvCell)
        .join(",") + "\n";
    const rows = entries
      .map((e) =>
        [
          e.id,
          e.customer_name,
          e.item_description,
          e.entry_type,
          e.payment_mode,
          e.hsn_code,
          e.gst_rate,
          e.total_amount,
          e.paid_amount,
          e.due_amount,
          e.raw_voice_text,
          e.created_at,
        ]
          .map(csvCell)
          .join(",")
      )
      .join("\n");
    const blob = new Blob(["\uFEFF" + header + rows], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `voicekhata-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const panelWrapProps = {
    role: "tabpanel" as const,
    id: `panel-${activeTab}`,
    "aria-labelledby": `tab-${activeTab}`,
  };

  if (activeTab === "sarvam") {
    return <SarvamSuitePanel initialMode={initialSarvamMode} onSpeakToAvatar={onSpeakToAvatar} />;
  }

  if (activeTab === "engine") {
    return (
      <div {...panelWrapProps}>
        <EnterprisePanel syncVersion={syncVersion} />
      </div>
    );
  }

  if (activeTab === "agents") {
    return (
      <div {...panelWrapProps}>
        <AgentControlPlane
          agentsData={agentsData}
          pendingLogId={busyAgentLogId}
          busyAgentSlug={busyAgentSlug}
          onApprove={onApproveAgent}
          onReject={onRejectAgent}
          onToggleAgent={onToggleAgent}
          onTriggerHeartbeat={onTriggerHeartbeat}
          onResetAgentBudget={onResetAgentBudget}
        />
      </div>
    );
  }

  if (activeTab === "udhari") {
    const overdueCount = debtors.filter((c) => (c.days_overdue || 0) > 7).length;
    return (
      <section {...panelWrapProps} className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-white/[0.08] pb-3.5">
          <div>
            <h2 className="font-serif text-3xl font-light tracking-wide text-white">Udhaar &amp; Recovery</h2>
            <p className="mt-0.5 text-xs font-light text-zinc-400">
              Track pending dues, pick the best reminder channel (Thompson Bandit), and send one-tap WhatsApp nudges.
            </p>
          </div>
          {onSpeakToAvatar && (
            <button
              type="button"
              onClick={() =>
                onSpeakToAvatar(
                  debtors.length > 0
                    ? `Total ${formatINR(stats?.total_outstanding || 0)} udhaar pending hai across ${debtors.length} accounts. Sabse upar ${debtors[0].name} ka ${formatINR(debtors[0].total_due)} baaki hai.`
                    : "Badhai ho! Abhi koi udhaar pending nahi hai.",
                  { personaId: "Kabir", mood: "happy", gesture: "ok" }
                )
              }
              className="ghost-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-[#f4ead8]"
            >
              <Volume2 className="h-3 w-3 text-[#d6c3a5]" aria-hidden="true" />
              Hear Summary
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="atelier-stat rounded-xl px-3.5 py-2.5">
            <div className="text-[9px] uppercase tracking-[0.18em] text-[#d6c3a5]">Receivable</div>
            <div className="mt-1 font-mono text-base text-[#f4ead8] tabular-nums">
              {formatINR(stats?.total_outstanding || 0)}
            </div>
          </div>
          <div className="atelier-stat rounded-xl px-3.5 py-2.5">
            <div className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">Accounts</div>
            <div className="mt-1 font-mono text-base text-white tabular-nums">{debtors.length}</div>
          </div>
          <div className="atelier-stat rounded-xl px-3.5 py-2.5">
            <div className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">Overdue &gt;7d</div>
            <div className={`mt-1 font-mono text-base tabular-nums ${overdueCount > 0 ? "text-amber-300" : "text-emerald-300"}`}>
              {overdueCount}
            </div>
          </div>
        </div>

        {debtors.length === 0 ? (
          <div className="atelier-glass rounded-2xl p-10 text-center text-xs uppercase tracking-[0.2em] text-zinc-400">
            Zero Outstanding
          </div>
        ) : (
          <div className="atelier-glass divide-y divide-white/[0.08] overflow-hidden rounded-2xl">
            {debtors.map((c) => {
              const busy = busyCustomerId === c.id;
              return (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition hover:bg-white/[0.03]"
                >
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-light tracking-wide text-white">{c.name}</span>
                      <span className="rounded-full border border-[#d6c3a5]/30 bg-[#d6c3a5]/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-[#f4ead8]">
                        {c.days_overdue}D DUE
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-400">
                      <span>{c.phone || "—"}</span>
                      {c.bandit && (
                        <span className="text-[10px] uppercase tracking-[0.12em] text-[#d6c3a5]">
                          · {c.bandit.channel.replace("_", " ")} · p={c.bandit.confidence.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-base font-light text-[#d6c3a5] tabular-nums">
                      {formatINR(c.total_due)}
                    </span>
                    {onSpeakToAvatar && (
                      <button
                        type="button"
                        aria-label={`Speak reminder for ${c.name}`}
                        onClick={() =>
                          onSpeakToAvatar(
                            `Namaste ${c.name} ji, aapka ${formatINR(c.total_due)} balance pending hai. Kripya convenience ke hisaab se UPI ya cash se settle kar dein. Dhanyavaad!`,
                            { personaId: "Riya", mood: "happy", gesture: "namaste" }
                          )
                        }
                        className="ghost-pill inline-flex h-7 w-7 items-center justify-center text-[#d6c3a5]"
                      >
                        <Volume2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onRemindCustomer(c.id)}
                      className="ghost-pill inline-flex items-center gap-1.5 px-3 py-1 text-[10px] uppercase tracking-[0.18em] disabled:opacity-40"
                    >
                      WhatsApp
                      <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onSettleCustomer(c.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#d6c3a5] px-3.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-black transition hover:bg-[#f4ead8] disabled:opacity-40"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Settle
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  if (activeTab === "gst") {
    const rows = gst?.transactions || [];
    return (
      <section {...panelWrapProps} className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-white/[0.08] pb-3.5">
          <div>
            <h2 className="font-serif text-3xl font-light tracking-wide text-white">GST &amp; Tax Desk</h2>
            <p className="mt-0.5 text-xs font-light text-zinc-400">
              {gst?.filing_period || "Current Filing Period"} · Real-time Output, ITC &amp; HSN Register.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onSpeakToAvatar && (
              <button
                type="button"
                onClick={() =>
                  onSpeakToAvatar(
                    `Is period mein output GST ${formatINR(gst?.output_gst || 0)}, input credit ${formatINR(gst?.input_itc || 0)}, aur net tax payable ${formatINR(gst?.net_payable || 0)} hai.`,
                    { personaId: "Meera", mood: "neutral", gesture: "ok" }
                  )
                }
                className="ghost-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] uppercase tracking-[0.18em]"
              >
                <Volume2 className="h-3 w-3 text-[#d6c3a5]" aria-hidden="true" />
                Speak
              </button>
            )}
            <button
              type="button"
              onClick={exportGstJson}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#d6c3a5]/60 bg-[#d6c3a5]/15 px-3.5 py-1.5 text-[10px] uppercase tracking-[0.18em] text-[#f4ead8] transition hover:bg-[#d6c3a5]/25"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              GSTR-3B JSON
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="atelier-stat rounded-xl px-3.5 py-2.5">
            <div className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">Output GST</div>
            <div className="mt-1 font-mono text-base text-white tabular-nums">
              {formatINR(gst?.output_gst || 0)}
            </div>
          </div>
          <div className="atelier-stat rounded-xl px-3.5 py-2.5">
            <div className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">Input ITC</div>
            <div className="mt-1 font-mono text-base text-zinc-200 tabular-nums">
              {formatINR(gst?.input_itc || 0)}
            </div>
          </div>
          <div className="atelier-stat rounded-xl px-3.5 py-2.5">
            <div className="text-[9px] uppercase tracking-[0.18em] text-[#d6c3a5]">Net Tax</div>
            <div className="mt-1 font-mono text-base text-[#f4ead8] tabular-nums">
              {formatINR(gst?.net_payable || 0)}
            </div>
          </div>
          <div className="atelier-stat rounded-xl px-3.5 py-2.5">
            <div className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">Est. CA Saved</div>
            <div className="mt-1 font-mono text-base text-emerald-300 tabular-nums">
              {formatINR(gst?.estimated_ca_savings || 0)}
            </div>
          </div>
        </div>

        <div className="atelier-glass overflow-hidden rounded-2xl">
          {rows.length === 0 ? (
            <div className="p-10 text-center text-xs uppercase tracking-[0.2em] text-zinc-500">
              No GST Records
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="gst-table-caption"
              className="table-wrapper max-h-[26rem]"
            >
              <table className="w-full text-left text-xs">
                <caption id="gst-table-caption" className="sr-only">
                  GST HSN Register
                </caption>
                <thead className="sticky top-0 z-10 border-b border-white/10 bg-[#0b0b0e] text-[10px] font-light uppercase tracking-[0.2em] text-zinc-500">
                  <tr>
                    <th scope="col" className="px-4 py-3">Party</th>
                    <th scope="col" className="px-4 py-3">HSN</th>
                    <th scope="col" className="px-4 py-3">Rate</th>
                    <th scope="col" className="px-4 py-3 text-right">Amount</th>
                    <th scope="col" className="px-4 py-3 text-right">Tax</th>
                    <th scope="col" className="px-4 py-3 text-right">Bill</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] tabular-nums">
                  {rows.slice(0, 20).map((row) => (
                    <tr key={row.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-3 font-light text-white">{row.customer_name}</td>
                      <td className="px-4 py-3 font-mono text-zinc-400">{row.hsn_code}</td>
                      <td className="px-4 py-3 font-mono text-zinc-400">{row.gst_rate}%</td>
                      <td className="px-4 py-3 text-right font-mono text-white">
                        {formatINR(row.amount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[#d6c3a5]">
                        {formatINR(row.tax_amount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {row.type !== "expense" && row.type !== "payment" ? (
                          <button
                            type="button"
                            onClick={() => onViewInvoice(row.id)}
                            aria-label={`Open GST invoice for ${row.customer_name}`}
                            className="text-zinc-400 hover:text-white"
                          >
                            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        ) : (
                          <span className="font-mono text-zinc-600">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    );
  }

  if (activeTab === "forecast") {
    const days = forecast?.days || [];
    const balances = days.map((d) => d.projected_balance);
    const maxBal = balances.length ? Math.max(...balances) : 0;
    const minBal = balances.length ? Math.min(...balances) : 0;
    const range = Math.max(1, maxBal - minBal);
    const plotted = days.map((d, i) => ({
      x: (i / Math.max(1, days.length - 1)) * 600,
      y: 132 - ((d.projected_balance - minBal) / range) * 108,
      bal: d.projected_balance,
      date: d.date,
    }));
    const points = plotted.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const payScoreVal = forecast?.payscore.score ?? stats?.payscore.score ?? 0;
    const areaPoints = `0,135 ${points} 600,135`;
    const peakPoint = plotted.reduce<(typeof plotted)[number] | null>(
      (best, cur) => (!best || cur.bal > best.bal ? cur : best),
      null
    );
    const lowPoint = plotted.reduce<(typeof plotted)[number] | null>(
      (best, cur) => (!best || cur.bal < best.bal ? cur : best),
      null
    );

    return (
      <section {...panelWrapProps} className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-white/[0.08] pb-3.5">
          <div>
            <h2 className="font-serif text-3xl font-light tracking-wide text-white">Cashflow Forecast</h2>
            <p className="mt-0.5 text-xs font-light text-zinc-400">
              30-day cash outlook factoring in Indian festival rushes, GSTR-3B dates, and your live PayScore.
            </p>
          </div>
          {onSpeakToAvatar && (
            <button
              type="button"
              onClick={() =>
                onSpeakToAvatar(
                  `Aapka PayScore ${payScoreVal} out of 100 hai. Agle 30 din mein peak projected balance ${formatINR(maxBal)} tak ja sakta hai.`,
                  { personaId: "Kalpana", mood: "happy", gesture: "ok" }
                )
              }
              className="ghost-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-[#f4ead8]"
            >
              <Volume2 className="h-3 w-3 text-[#d6c3a5]" aria-hidden="true" />
              Speak Outlook
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="atelier-stat rounded-xl px-3.5 py-2.5">
            <div className="text-[9px] uppercase tracking-[0.18em] text-[#d6c3a5]">Peak Balance</div>
            <div className="mt-1 font-mono text-base text-[#f4ead8] tabular-nums">{formatINR(maxBal)}</div>
          </div>
          <div className="atelier-stat rounded-xl px-3.5 py-2.5">
            <div className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">Lowest Point</div>
            <div className="mt-1 font-mono text-base text-white tabular-nums">{formatINR(minBal)}</div>
          </div>
          <div className="atelier-stat rounded-xl px-3.5 py-2.5">
            <div className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">GSTR-3B Due</div>
            <div className="mt-1 font-mono text-base text-zinc-200 tabular-nums">
              {typeof forecast?.gst_days_left === "number" ? `${forecast.gst_days_left}d` : "—"}
            </div>
          </div>
          <div className="atelier-stat rounded-xl px-3.5 py-2.5">
            <div className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">PayScore</div>
            <div className="mt-1 font-mono text-base text-emerald-300 tabular-nums">{payScoreVal}/100</div>
          </div>
        </div>

        <div className="atelier-glass rounded-2xl p-5">
          {days.length === 0 ? (
            <div className="py-12 text-center text-xs uppercase tracking-[0.2em] text-zinc-500">
              Loading Model
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono text-[10px] text-zinc-400 tabular-nums">
                <span>{days[0]?.date || "Day 1"}</span>
                <span className="text-[#d6c3a5]">
                  {formatINR(minBal)} to {formatINR(maxBal)} · 30-Day Curve
                </span>
                <span>{days[days.length - 1]?.date || "Day 30"}</span>
              </div>
              <svg
                viewBox="0 0 600 144"
                role="img"
                aria-labelledby="forecast-svg-title forecast-svg-desc"
                className="h-44 w-full"
              >
                <defs>
                  <linearGradient id="forecastGoldGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#d6c3a5" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#d6c3a5" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <title id="forecast-svg-title">30-Day Projected Cash Balance</title>
                <desc id="forecast-svg-desc">
                  Range {formatINR(minBal)} to {formatINR(maxBal)}
                </desc>
                <line x1="0" y1="24" x2="600" y2="24" stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />
                <line x1="0" y1="78" x2="600" y2="78" stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />
                <line x1="0" y1="135" x2="600" y2="135" stroke="rgba(255,255,255,0.1)" />
                <polygon fill="url(#forecastGoldGrad)" points={areaPoints} />
                <polyline
                  fill="none"
                  stroke="#d6c3a5"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  points={points}
                />
                {peakPoint && (
                  <circle cx={peakPoint.x} cy={peakPoint.y} r="3.5" fill="#f4ead8" stroke="#0b0b0e" strokeWidth="1.5" />
                )}
                {lowPoint && lowPoint !== peakPoint && (
                  <circle cx={lowPoint.x} cy={lowPoint.y} r="3" fill="#a1a1aa" stroke="#0b0b0e" strokeWidth="1.5" />
                )}
              </svg>
            </div>
          )}

          {days.some((d) => d.festival) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {(() => {
                const groups = new Map<string, typeof days>();
                for (const d of days) {
                  if (!d.festival) continue;
                  const arr = groups.get(d.festival) || [];
                  arr.push(d);
                  groups.set(d.festival, arr);
                }
                return Array.from(groups.values()).map((arr) => {
                  // Pick the center/peak festival day (e.g. 14 Jan for 13-15 window, 31 Dec for 30-31)
                  const peak = arr.length === 2 ? arr[1] : arr[Math.floor(arr.length / 2)];
                  return (
                    <span
                      key={peak.day}
                      className="rounded-full border border-white/15 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-300"
                    >
                      {peak.date || peak.day} · {peak.festival}
                    </span>
                  );
                });
              })()}
            </div>
          )}
          {(forecast?.crunch_warnings?.length ?? 0) > 0 && (
            <div className="mt-3 rounded-xl border border-[#d6c3a5]/30 bg-[#d6c3a5]/10 px-3 py-2 text-[11px] font-light text-[#f5f2eb]">
              {forecast?.crunch_warnings?.[0]}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(forecast?.schemes || []).map((s) => (
            <div key={s.name} className="atelier-stat rounded-2xl p-4">
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#d6c3a5]">{s.name}</div>
              <p className="mt-1.5 text-xs font-light text-white">{s.benefit}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // Default Tab: Luxury Atelier Ledger Register
  return (
    <section {...panelWrapProps} className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-white/[0.08] pb-3.5">
        <div>
          <h2 className="font-serif text-3xl font-light tracking-wide text-white">Ledger &amp; Cashbook</h2>
          <p className="mt-0.5 text-xs font-light text-zinc-400">
            Every spoken entry, scanned bill, and 8-app payout logged instantly to local SQLite WAL.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onMorningBriefing}
            disabled={briefingLoading}
            className="ghost-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-[#f4ead8] disabled:opacity-40"
          >
            <Volume2 className="h-3 w-3 text-[#d6c3a5]" aria-hidden="true" />
            {briefingLoading ? "..." : "Briefing"}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            aria-label="Export Khata CSV"
            className="ghost-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] uppercase tracking-[0.18em]"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="atelier-stat rounded-xl px-3.5 py-2.5">
          <div className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">Sales Today</div>
          <div className="mt-1 font-mono text-base text-white tabular-nums">
            {formatINR(stats?.total_sales_today || 0)}
          </div>
        </div>
        <div className="atelier-stat rounded-xl px-3.5 py-2.5">
          <div className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">Expenses</div>
          <div className="mt-1 font-mono text-base text-zinc-300 tabular-nums">
            {formatINR(stats?.total_expense_today || 0)}
          </div>
        </div>
        <div className="atelier-stat rounded-xl px-3.5 py-2.5">
          <div className="text-[9px] uppercase tracking-[0.18em] text-[#d6c3a5]">Udhaar Due</div>
          <div className="mt-1 font-mono text-base text-[#f4ead8] tabular-nums">
            {formatINR(stats?.total_outstanding || 0)}
          </div>
        </div>
        <div className="atelier-stat rounded-xl px-3.5 py-2.5">
          <div className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">Entries</div>
          <div className="mt-1 font-mono text-base text-emerald-300 tabular-nums">{entries.length}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {(["all", "sale", "credit", "payment", "expense"] as const).map((tp) => (
            <button
              key={tp}
              type="button"
              onClick={() => setEntryTypeFilter(tp)}
              className={`rounded-full border px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] transition ${
                entryTypeFilter === tp
                  ? "border-[#d6c3a5]/70 bg-[#d6c3a5]/20 text-[#f4ead8]"
                  : "border-white/10 text-zinc-400 hover:border-white/25 hover:text-white"
              }`}
            >
              {tp}
            </button>
          ))}
        </div>
        <div className="flex min-w-[180px] flex-1 items-center gap-2 border-b border-white/15 pb-1.5 focus-within:border-[#d6c3a5]">
          <Search className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
          <label htmlFor={searchInputId} className="sr-only">
            Filter ledger
          </label>
          <input
            id={searchInputId}
            type="text"
            value={entrySearch}
            onChange={(e) => setEntrySearch(e.target.value)}
            placeholder="Filter party, item, HSN..."
            className="w-full bg-transparent text-xs font-light tracking-wide text-white placeholder-zinc-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="atelier-glass overflow-hidden rounded-2xl">
        <div className="max-h-[calc(100dvh-250px)] divide-y divide-white/[0.06] overflow-y-auto">
          {isLoading && entries.length === 0 ? (
            <div className="p-8 text-center text-[11px] uppercase tracking-[0.2em] text-zinc-500">
              Loading
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="p-10 text-center text-[11px] uppercase tracking-[0.2em] text-zinc-500">
              No Entries
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const isCredit = entry.entry_type === "credit";
              const isExpense = entry.entry_type === "expense";
              const canInvoice = !isExpense && entry.entry_type !== "payment";
              return (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-white/[0.03]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span className="truncate text-sm font-light tracking-wide text-white">
                        {entry.customer_name}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                        {entry.entry_type}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] font-light text-zinc-500">
                      {entry.item_description} · HSN {entry.hsn_code}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right font-mono tabular-nums">
                      <div
                        className={`text-sm font-light ${
                          isExpense
                            ? "text-zinc-400"
                            : isCredit
                            ? "text-[#d6c3a5]"
                            : "text-white"
                        }`}
                      >
                        {formatINR(entry.total_amount)}
                      </div>
                      {entry.due_amount > 0 && (
                        <div className="text-[10px] text-zinc-500">
                          DUE {formatINR(entry.due_amount)}
                        </div>
                      )}
                    </div>
                    {canInvoice && (
                      <button
                        type="button"
                        onClick={() => onViewInvoice(entry.id)}
                        aria-label={`View GST bill for ${entry.customer_name}`}
                        className="text-zinc-500 transition hover:text-white"
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      aria-label={`Delete entry ${entry.customer_name} ${formatINR(entry.total_amount)}`}
                      className="text-zinc-600 transition hover:text-zinc-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
