import React, { useMemo, useState } from 'react';
import { Car, Plus, Receipt, Trash2, ArrowUpRight, X } from 'lucide-react';
import {
  AppState,
  ExpenseRecord,
  LoggedTrip,
  RegionPreset,
  RoutePreset,
  T2125Category,
} from '../types';
import { formatCAD, formatRefCode, todayISO } from '../utils/calculations';

interface ExpensesTabProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  region: RegionPreset;
  onUseKmInQuote: (km: number) => void;
}

const CATEGORIES: T2125Category[] = [
  'Supplies',
  'Motor vehicle expenses',
  'Small tools & safety gear',
  'Advertising & admin',
];

export const ExpensesTab: React.FC<ExpensesTabProps> = ({
  state,
  setState,
  region,
  onUseKmInQuote,
}) => {
  const [date, setDate] = useState(todayISO());
  const [vendor, setVendor] = useState('');
  const [description, setDescription] = useState('');
  const [preTax, setPreTax] = useState('');
  const [hstPaid, setHstPaid] = useState('0.00');
  const [category, setCategory] = useState<T2125Category>('Supplies');
  const [linkedRef, setLinkedRef] = useState('');

  const [tripRef, setTripRef] = useState('');
  const [tripDate, setTripDate] = useState(todayISO());
  const [showAddRoute, setShowAddRoute] = useState(false);
  const [newRouteLabel, setNewRouteLabel] = useState('');
  const [newRouteKm, setNewRouteKm] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((p) => (p === msg ? null : p)), 3000);
  };

  const allRoutes: RoutePreset[] = [
    ...region.starterRoutes,
    ...(state.customRoutesByRegion[region.id] || []),
  ];

  const refSuggestions = useMemo(() => {
    const codes = state.savedInvoices.map((i) => i.refCode);
    const upcoming = formatRefCode(state.nextRefSeq);
    return Array.from(new Set([upcoming, ...codes]));
  }, [state.savedInvoices, state.nextRefSeq]);

  const handleAutoFillHst = () => {
    const p = parseFloat(preTax);
    if (!Number.isFinite(p) || p < 0) return;
    setHstPaid((p * 0.13).toFixed(2));
  };

  const handleLogReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseFloat(preTax);
    const h = parseFloat(hstPaid) || 0;
    if (!vendor.trim() || !Number.isFinite(p) || p <= 0) return;

    const record: ExpenseRecord = {
      id: `exp_${Date.now()}`,
      date: date || todayISO(),
      vendor: vendor.trim(),
      description: description.trim() || category,
      preTaxCAD: Math.round(p * 100) / 100,
      hstPaidCAD: Math.max(0, Math.round(h * 100) / 100),
      category,
      linkedRef: linkedRef.trim(),
    };

    setState((prev) => ({
      ...prev,
      expenses: [record, ...prev.expenses],
    }));

    setVendor('');
    setDescription('');
    setPreTax('');
    setHstPaid('0.00');
    setLinkedRef('');
    notify(`Logged ${formatCAD(record.preTaxCAD + record.hstPaidCAD)} receipt`);
  };

  const handleQuickLogTrip = (route: RoutePreset) => {
    const trip: LoggedTrip = {
      id: `trip_${Date.now()}`,
      date: tripDate || todayISO(),
      routeLabel: route.label,
      km: route.km,
      linkedRef: tripRef.trim(),
    };
    setState((prev) => ({
      ...prev,
      loggedTrips: [trip, ...prev.loggedTrips],
    }));
    notify(`Logged ${route.km} km (${route.label})`);
  };

  const handleAddCustomRoute = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newRouteLabel.trim();
    const km = parseFloat(newRouteKm);
    if (!label || !Number.isFinite(km) || km <= 0) return;

    const formattedLabel = label.includes('km') ? label : `${label} (${km} km)`;
    const route: RoutePreset = {
      id: `croute_${Date.now()}`,
      label: formattedLabel,
      km: Math.round(km * 10) / 10,
      isCustom: true,
    };

    setState((prev) => ({
      ...prev,
      customRoutesByRegion: {
        ...prev.customRoutesByRegion,
        [region.id]: [...(prev.customRoutesByRegion[region.id] || []), route],
      },
    }));

    setNewRouteLabel('');
    setNewRouteKm('');
    setShowAddRoute(false);
    notify(`Added custom route (${route.km} km)`);
  };

  const totalReceiptsSpend = state.expenses.reduce(
    (acc, e) => acc + e.preTaxCAD + e.hstPaidCAD,
    0
  );
  const totalLoggedKm = state.loggedTrips.reduce((acc, t) => acc + t.km, 0);

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 text-emerald-700"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* 5-SECOND RECEIPT LOGGER */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                5-Second Receipt Logger
              </h2>
              <p className="text-xs text-slate-500">
                Mapped directly to CRA Form T2125 expense categories
              </p>
            </div>
            <Receipt className="h-5 w-5 text-emerald-700" />
          </div>

          <form onSubmit={handleLogReceipt} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Date</span>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-600">Vendor</span>
                <input
                  type="text"
                  required
                  value={vendor}
                  onChange={(e) => setVendor(e.target.value)}
                  placeholder="e.g. Canadian Tire, Esso"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-slate-600">Description</span>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Microfibre cloths, fuel, drill bits"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-600">Pre-Tax Amount ($ CAD)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={preTax}
                  onChange={(e) => setPreTax(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm tabular-nums"
                />
              </label>

              <div>
                <span className="text-xs font-medium text-slate-600">HST Paid ($ CAD)</span>
                <div className="mt-1 flex gap-2">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={hstPaid}
                    onChange={(e) => setHstPaid(e.target.value)}
                    className="min-h-[44px] flex-1 rounded-xl border border-slate-300 px-3 font-mono text-sm tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleAutoFillHst}
                    className="min-h-[44px] rounded-xl border border-emerald-700 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                  >
                    13% HST
                  </button>
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-600">CRA T2125 Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as T2125Category)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-600">
                  Linked Job Ref (optional)
                </span>
                <input
                  type="text"
                  list="fq-ref-list"
                  value={linkedRef}
                  onChange={(e) => setLinkedRef(e.target.value)}
                  placeholder="e.g. FQ-2026-001"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
                />
                <datalist id="fq-ref-list">
                  {refSuggestions.map((code) => (
                    <option key={code} value={code} />
                  ))}
                </datalist>
              </label>
            </div>

            <button
              type="submit"
              className="min-h-[48px] w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Log Receipt Expense
            </button>
          </form>

          {/* Receipts History */}
          <div className="border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Logged Receipts ({state.expenses.length})</span>
              <span className="font-mono tabular-nums">{formatCAD(totalReceiptsSpend)} total</span>
            </div>

            {state.expenses.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No receipts logged yet. Add supply or vehicle receipts above, or log directly from the Quote supply checklist.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-slate-100">
                {state.expenses.map((exp) => (
                  <div key={exp.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {exp.vendor} · {exp.description}
                      </div>
                      <div className="text-xs text-slate-500">
                        {exp.date} · {exp.category}
                        {exp.linkedRef ? ` · ${exp.linkedRef}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {formatCAD(exp.preTaxCAD + exp.hstPaidCAD)}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          HST {formatCAD(exp.hstPaidCAD)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            expenses: prev.expenses.filter((x) => x.id !== exp.id),
                          }))
                        }
                        aria-label="Delete receipt"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ROUND-TRIP MILEAGE LOGGER */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Round-Trip Mileage Logger
              </h2>
              <p className="text-xs text-slate-500">
                Tap a {region.shortLabel} route to log business travel km
              </p>
            </div>
            <Car className="h-5 w-5 text-emerald-700" />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Trip Date</span>
              <input
                type="date"
                value={tripDate}
                onChange={(e) => setTripDate(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Linked Job Ref (optional)</span>
              <input
                type="text"
                list="fq-ref-list"
                value={tripRef}
                onChange={(e) => setTripRef(e.target.value)}
                placeholder="e.g. FQ-2026-001"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
              />
            </label>
          </div>

          {/* Starter + Custom Routes */}
          <div className="space-y-2">
            {allRoutes.map((route) => (
              <div
                key={route.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900">{route.label}</div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    {route.km} km round trip
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleQuickLogTrip(route)}
                    className="min-h-[40px] rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Log Trip
                  </button>
                  <button
                    type="button"
                    onClick={() => onUseKmInQuote(route.km)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <span>Use in Quote</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                  {route.isCustom && (
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          customRoutesByRegion: {
                            ...prev.customRoutesByRegion,
                            [region.id]: (prev.customRoutesByRegion[region.id] || []).filter(
                              (r) => r.id !== route.id
                            ),
                          },
                        }))
                      }
                      aria-label={`Delete route ${route.label}`}
                      className="min-h-[40px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {!showAddRoute ? (
            <button
              type="button"
              onClick={() => setShowAddRoute(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-700 hover:text-emerald-800"
            >
              <Plus className="h-4 w-4" />
              <span>Add Custom Route</span>
            </button>
          ) : (
            <form
              onSubmit={handleAddCustomRoute}
              className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3"
            >
              <input
                type="text"
                required
                value={newRouteLabel}
                onChange={(e) => setNewRouteLabel(e.target.value)}
                placeholder="Route name (e.g. Drumbo to Brantford)"
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm sm:col-span-2"
              />
              <input
                type="number"
                step="0.5"
                min="1"
                required
                value={newRouteKm}
                onChange={(e) => setNewRouteKm(e.target.value)}
                placeholder="Round-trip km"
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums"
              />
              <div className="flex gap-2 sm:col-span-3">
                <button
                  type="submit"
                  className="min-h-[44px] rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white"
                >
                  Save Route
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddRoute(false)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Logged Trips History */}
          <div className="border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Logged Business Trips ({state.loggedTrips.length})</span>
              <span className="font-mono tabular-nums">{totalLoggedKm.toFixed(1)} km</span>
            </div>

            {state.loggedTrips.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No trips logged yet. Tap &ldquo;Log Trip&rdquo; on any route above to track CRA business km.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-slate-100">
                {state.loggedTrips.map((trip) => (
                  <div key={trip.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900">{trip.routeLabel}</div>
                      <div className="text-slate-500">
                        {trip.date}
                        {trip.linkedRef ? ` · ${trip.linkedRef}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {trip.km} km
                      </span>
                      <button
                        type="button"
                        onClick={() => onUseKmInQuote(trip.km)}
                        className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Use
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            loggedTrips: prev.loggedTrips.filter((t) => t.id !== trip.id),
                          }))
                        }
                        aria-label="Delete trip"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
