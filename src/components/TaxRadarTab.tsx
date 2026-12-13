import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  LockOpen,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { AppState, T2125Category } from '../types';
import { calculateTaxRadar, formatCAD, generateT2125Csv, todayISO } from '../utils/calculations';

interface TaxRadarTabProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
}

export const TaxRadarTab: React.FC<TaxRadarTabProps> = ({ state, setState }) => {
  const summary = useMemo(
    () =>
      calculateTaxRadar({
        invoices: state.savedInvoices,
        expenses: state.expenses,
        loggedTrips: state.loggedTrips,
        hstRegistered: state.hstRegistered,
        taxSetAsidePct: state.taxSetAsidePct,
        prior4QBaseline: state.prior4QBaseline,
      }),
    [
      state.savedInvoices,
      state.expenses,
      state.loggedTrips,
      state.hstRegistered,
      state.taxSetAsidePct,
      state.prior4QBaseline,
    ]
  );

  const handleDownloadCsv = () => {
    const csv = generateT2125Csv({
      businessName: state.businessProfile.businessName,
      hstRegistered: state.hstRegistered,
      hstNumber: state.businessProfile.hstNumber,
      taxSummary: summary,
      invoices: state.savedInvoices,
      expenses: state.expenses,
      trips: state.loggedTrips,
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FairQuote-ON-T2125-${todayISO()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT: TAX & CPP SET-ASIDE JAR + HST MODE */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Tax & CPP Set-Aside Jar
                </h2>
                <p className="text-xs text-slate-500">
                  Calculated proportionally from paid & deposit invoice amounts minus deductible CRA T2125 receipts
                </p>
              </div>
              <label className="block w-28">
                <span className="text-[11px] font-medium text-slate-600">Set-Aside %</span>
                <input
                  type="number"
                  min="0"
                  max="70"
                  step="1"
                  value={state.taxSetAsidePct}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      taxSetAsidePct: Math.min(70, Math.max(0, parseFloat(e.target.value) || 0)),
                    }))
                  }
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm font-bold tabular-nums"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-xs font-medium text-slate-500">Paid Revenue</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {formatCAD(summary.paidRevenuePreTax)}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-xs font-medium text-slate-500">Deductible Expenses</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {formatCAD(summary.deductibleExpenses)}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 col-span-2 sm:col-span-1">
                <div className="text-xs font-medium text-slate-500">Est. Net Profit</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {formatCAD(summary.estNetProfit)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
                <div className="text-xs font-semibold text-amber-900">
                  Tax Jar Set-Aside ({state.taxSetAsidePct}%)
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-amber-950 tabular-nums">
                  {formatCAD(summary.taxJarSetAside)}
                </div>
                <div className="mt-1 text-[11px] text-amber-800">
                  Hold aside for CRA income tax & CPP contributions
                </div>
              </div>

              <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4">
                <div className="text-xs font-semibold text-emerald-900">Safe to Spend</div>
                <div className="mt-1 font-mono text-2xl font-bold text-emerald-950 tabular-nums">
                  {formatCAD(summary.safeToSpend)}
                </div>
                <div className="mt-1 text-[11px] text-emerald-800">
                  After expenses & {state.taxSetAsidePct}% tax reserve
                </div>
              </div>
            </div>

            {/* Category Breakdown */}
            <div className="border-t border-slate-200 pt-3">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>CRA Form T2125 Category Breakdown</span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {summary.totalBusinessKm.toFixed(1)} business km logged
                </span>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(Object.keys(summary.expensesByCategory) as T2125Category[]).map((cat) => (
                  <div
                    key={cat}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                  >
                    <span className="text-slate-700">{cat}</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      {formatCAD(summary.expensesByCategory[cat])}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 13% ONTARIO HST REGISTRATION TOGGLE */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  13% Ontario HST Registration
                </h2>
                <p className="text-xs text-slate-500">
                  {state.hstRegistered
                    ? 'HST-Registered: Charging 13% HST & tracking Input Tax Credits (ITCs)'
                    : 'Small Supplier Mode: Not charging HST; HST paid on supplies counts in cost & deduction'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={state.hstRegistered}
                onClick={() =>
                  setState((prev) => ({ ...prev, hstRegistered: !prev.hstRegistered }))
                }
                className={`min-h-[44px] rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                  state.hstRegistered
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-slate-300 bg-slate-100 text-slate-800'
                }`}
              >
                {state.hstRegistered ? 'HST Registered: ON' : 'Small Supplier: OFF'}
              </button>
            </div>

            {state.hstRegistered && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 border-t border-slate-100 pt-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">HST Collected</div>
                  <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {formatCAD(summary.hstCollected)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">Input Tax Credits</div>
                  <div className="mt-1 font-mono text-lg font-bold text-emerald-800 tabular-nums">
                    -{formatCAD(summary.totalITCs)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-300 bg-slate-900 p-3 text-white">
                  <div className="text-xs text-slate-300">Net HST Owing</div>
                  <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                    {formatCAD(summary.netHstOwing)}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT: $30,000 SMALL-SUPPLIER THRESHOLD + CSV EXPORT + DEMO UNLOCK */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  $30,000 Rolling 4-Quarter Radar
                </h2>
                <p className="text-xs text-slate-500">
                  CRA mandatory HST registration threshold across 4 consecutive quarters
                </p>
              </div>
              {summary.thresholdAlert === 'red' ? (
                <ShieldAlert className="h-5 w-5 shrink-0 text-red-700" />
              ) : summary.thresholdAlert === 'amber' ? (
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
              ) : (
                <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-700" />
              )}
            </div>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">
                Prior 4-Quarter Revenue Baseline ($ CAD)
              </span>
              <input
                type="number"
                min="0"
                step="100"
                value={state.prior4QBaseline}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    prior4QBaseline: Math.max(0, parseFloat(e.target.value) || 0),
                  }))
                }
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm font-semibold tabular-nums"
              />
            </label>

            <div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-slate-700">
                  Rolling Total:{' '}
                  <strong className="font-mono text-slate-900 tabular-nums">
                    {formatCAD(summary.rolling4QRevenue)}
                  </strong>
                </span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {summary.thresholdPct.toFixed(1)}% of $30,000
                </span>
              </div>
              <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full transition-all ${
                    summary.thresholdAlert === 'red'
                      ? 'bg-red-600'
                      : summary.thresholdAlert === 'amber'
                      ? 'bg-amber-500'
                      : 'bg-emerald-600'
                  }`}
                  style={{ width: `${summary.thresholdPct}%` }}
                />
              </div>
            </div>

            {summary.thresholdAlert === 'red' && (
              <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                <div>
                  <strong>Red Alert ($27,500+):</strong> You are very close to or above the $30,000 CRA small-supplier limit. Prepare to register for an Ontario HST number and turn on HST mode.
                </div>
              </div>
            )}

            {summary.thresholdAlert === 'amber' && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <strong>Amber Alert ($22,500+):</strong> Watch your rolling 4-quarter revenue carefully so an HST registration trigger doesn&rsquo;t surprise you.
                </div>
              </div>
            )}

            {summary.thresholdAlert === 'safe' && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>
                  Under $22,500 rolling 4-quarter threshold — Small Supplier status applies unless voluntarily registered.
                </span>
              </div>
            )}
          </section>

          {/* CRA FORM T2125 CSV EXPORT */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-slate-900">
              CRA Form T2125 & HST Export
            </h2>
            <p className="text-xs text-slate-600">
              Downloads a spreadsheet CSV grouped by CRA Form T2125 expense categories, itemized receipts, logged business km routes, and proportional paid invoice revenue.
            </p>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Download className="h-4 w-4" />
              <span>Export CRA T2125 & HST CSV</span>
            </button>
          </section>

          {/* DEMO UNLOCK TOGGLE */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
                  <LockOpen className="h-4 w-4 text-emerald-700" />
                  <span>Preview Quote Limit Unlock</span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Free preview caps active unpaid quotes at 3. Toggle to unlock unlimited quotes in this browser.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={state.demoUnlocked}
                onClick={() =>
                  setState((prev) => ({ ...prev, demoUnlocked: !prev.demoUnlocked }))
                }
                className={`min-h-[44px] shrink-0 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                  state.demoUnlocked
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-slate-300 bg-slate-100 text-slate-800'
                }`}
              >
                {state.demoUnlocked ? 'Unlocked' : '3-Quote Limit'}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
