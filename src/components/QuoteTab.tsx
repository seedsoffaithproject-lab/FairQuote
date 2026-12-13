import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  AppState,
  CustomLineItem,
  JobTemplate,
  PaymentMethodKey,
  RegionPreset,
  SavedInvoice,
  ScopeChip,
  SupplyChecklistItem,
  TierKey,
  TradePreset,
} from '../types';
import {
  addDaysISO,
  buildAcceptedPaymentInstructions,
  calculateInvoiceFinancials,
  calculateQuoteTiers,
  classifyBenchmark,
  formatCAD,
  formatCADWhole,
  formatRefCode,
  getEffectiveBenchmarks,
  getScaledHourlyTarget,
  todayISO,
} from '../utils/calculations';

interface QuoteTabProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  region: RegionPreset;
  trade: TradePreset;
  onGoToTab: (tab: 'invoices' | 'expenses' | 'tax') => void;
}

export const QuoteTab: React.FC<QuoteTabProps> = ({
  state,
  setState,
  region,
  trade,
  onGoToTab,
}) => {
  const [showAddTemplate, setShowAddTemplate] = useState(false);
  const [tplTitle, setTplTitle] = useState('');
  const [tplHours, setTplHours] = useState('2.5');
  const [tplKm, setTplKm] = useState('');
  const [tplNote, setTplNote] = useState('');

  const [showAddSupply, setShowAddSupply] = useState(false);
  const [newSupplyName, setNewSupplyName] = useState('');
  const [newSupplyCost, setNewSupplyCost] = useState('');

  const [showAddLineItem, setShowAddLineItem] = useState(false);
  const [newLineDesc, setNewLineDesc] = useState('');
  const [newLineAmount, setNewLineAmount] = useState('');
  const [newLineTaxable, setNewLineTaxable] = useState(true);

  const [showAddScopeChip, setShowAddScopeChip] = useState(false);
  const [newChipLabel, setNewChipLabel] = useState('');
  const [newChipHours, setNewChipHours] = useState('0.5');
  const [newChipSupplies, setNewChipSupplies] = useState('0');

  const [editingBenchmarks, setEditingBenchmarks] = useState(false);
  const [showSpotForm, setShowSpotForm] = useState(false);
  const [spotCompetitor, setSpotCompetitor] = useState('');
  const [spotPrice, setSpotPrice] = useState('');
  const [spotNote, setSpotNote] = useState('');

  const [editingTier, setEditingTier] = useState<TierKey | null>(null);
  const [showT2125Panel, setShowT2125Panel] = useState(false);
  const [showPrintableModal, setShowPrintableModal] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [limitAlert, setLimitAlert] = useState(false);

  const notify = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => setFeedbackBanner((prev) => (prev === msg ? null : prev)), 3200);
  };

  const targetHourly = getScaledHourlyTarget(trade, region, state.customHourlyTargets);
  const benchmarks = getEffectiveBenchmarks(trade, region, state.manualBenchmarks);

  const customTemplates = state.customTemplatesByTrade[trade.id] || [];
  const allTemplates: JobTemplate[] = [...trade.starterTemplates, ...customTemplates];

  const customChips = state.customScopeChipsByTrade[trade.id] || [];
  const allScopeChips: ScopeChip[] = [...trade.scopeChips, ...customChips];

  const allRoutes = [...region.starterRoutes, ...(state.customRoutesByRegion[region.id] || [])];

  const currentSupplies: SupplyChecklistItem[] =
    state.quoteDraft.suppliesByTrade[trade.id] ||
    trade.defaultSupplies.map((s) => ({
      id: s.id,
      name: s.name,
      cost: s.cost,
      status: 'have',
    }));

  const activeChips = allScopeChips.filter((c) =>
    state.quoteDraft.activeScopeChipIds.includes(c.id)
  );
  const extraScopeHours = activeChips.reduce((acc, c) => acc + c.addHours, 0);
  const extraScopeSupplies = activeChips.reduce((acc, c) => acc + c.addSupplies, 0);

  const calc = useMemo(
    () =>
      calculateQuoteTiers({
        trade,
        region,
        estimatedHours: state.quoteDraft.estimatedHours,
        minCalloutEnabled: state.quoteDraft.minCalloutEnabled,
        targetNetHourly: targetHourly,
        roundTripKm: state.quoteDraft.roundTripKm,
        vehicleKmRate: state.vehicleKmRate,
        taxSetAsidePct: state.taxSetAsidePct,
        hstRegistered: state.hstRegistered,
        supplies: currentSupplies,
        customLineItems: state.quoteDraft.customLineItems,
        tierOverrides: state.quoteDraft.tierOverrides,
        benchmarks,
        extraScopeHours,
        extraScopeSupplies,
      }),
    [
      trade,
      region,
      state.quoteDraft.estimatedHours,
      state.quoteDraft.minCalloutEnabled,
      targetHourly,
      state.quoteDraft.roundTripKm,
      state.vehicleKmRate,
      state.taxSetAsidePct,
      state.hstRegistered,
      currentSupplies,
      state.quoteDraft.customLineItems,
      state.quoteDraft.tierOverrides,
      benchmarks,
      extraScopeHours,
      extraScopeSupplies,
    ]
  );

  const selectedTierData = calc.tiers[state.quoteDraft.selectedTier];
  const nextRefCode = formatRefCode(state.nextRefSeq);

  const activeUnpaidCount = useMemo(
    () =>
      state.savedInvoices.filter((inv) => {
        const fin = calculateInvoiceFinancials(inv);
        return fin.status !== 'paid';
      }).length,
    [state.savedInvoices]
  );

  const updateDraft = (patch: Partial<AppState['quoteDraft']>) => {
    setState((prev) => ({
      ...prev,
      quoteDraft: { ...prev.quoteDraft, ...patch },
    }));
  };

  const applyTemplate = (tpl: JobTemplate) => {
    setState((prev) => ({
      ...prev,
      quoteDraft: {
        ...prev.quoteDraft,
        jobTitle: tpl.title,
        estimatedHours: tpl.defaultHours,
        roundTripKm:
          typeof tpl.defaultRoundTripKm === 'number'
            ? tpl.defaultRoundTripKm
            : prev.quoteDraft.roundTripKm,
        minCalloutEnabled:
          typeof tpl.minCalloutHours === 'number'
            ? tpl.minCalloutHours > 0 && trade.defaultMinCalloutEnabled
            : prev.quoteDraft.minCalloutEnabled,
      },
    }));
    notify(`Loaded "${tpl.title}"`);
  };

  const handleAddTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const title = tplTitle.trim();
    const hrs = parseFloat(tplHours);
    if (!title || !Number.isFinite(hrs) || hrs <= 0) return;
    const kmVal = tplKm.trim() ? parseFloat(tplKm) : undefined;
    const created: JobTemplate = {
      id: `ctpl_${Date.now()}`,
      title,
      defaultHours: Math.max(0.5, Math.round(hrs * 2) / 2),
      defaultRoundTripKm: kmVal && Number.isFinite(kmVal) && kmVal >= 0 ? kmVal : undefined,
      note: tplNote.trim() || undefined,
      isCustom: true,
    };
    setState((prev) => ({
      ...prev,
      customTemplatesByTrade: {
        ...prev.customTemplatesByTrade,
        [trade.id]: [...(prev.customTemplatesByTrade[trade.id] || []), created],
      },
    }));
    setTplTitle('');
    setTplHours('2.5');
    setTplKm('');
    setTplNote('');
    setShowAddTemplate(false);
    notify('Saved custom job template');
  };

  const handleDeleteTemplate = (tplId: string) => {
    setState((prev) => ({
      ...prev,
      customTemplatesByTrade: {
        ...prev.customTemplatesByTrade,
        [trade.id]: (prev.customTemplatesByTrade[trade.id] || []).filter((t) => t.id !== tplId),
      },
    }));
  };

  const handleHourlyChange = (val: number) => {
    const key = `${region.id}:${trade.id}`;
    setState((prev) => ({
      ...prev,
      customHourlyTargets: {
        ...prev.customHourlyTargets,
        [key]: Math.max(1, val),
      },
    }));
  };

  const handleResetRegionDefaults = () => {
    const key = `${region.id}:${trade.id}`;
    setState((prev) => {
      const nextHourly = { ...prev.customHourlyTargets };
      delete nextHourly[key];
      const nextBench = { ...prev.manualBenchmarks };
      delete nextBench[key];
      return {
        ...prev,
        customHourlyTargets: nextHourly,
        manualBenchmarks: nextBench,
        quoteDraft: {
          ...prev.quoteDraft,
          roundTripKm: region.defaultRoundTripKm,
        },
      };
    });
    setEditingBenchmarks(false);
    notify(`Reset ${region.shortLabel} defaults`);
  };

  const updateSuppliesForTrade = (updater: (list: SupplyChecklistItem[]) => SupplyChecklistItem[]) => {
    setState((prev) => ({
      ...prev,
      quoteDraft: {
        ...prev.quoteDraft,
        suppliesByTrade: {
          ...prev.quoteDraft.suppliesByTrade,
          [trade.id]: updater(currentSupplies),
        },
      },
    }));
  };

  const handleAddSupply = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newSupplyName.trim();
    const cost = parseFloat(newSupplyCost);
    if (!name || !Number.isFinite(cost) || cost < 0) return;
    updateSuppliesForTrade((list) => [
      ...list,
      { id: `sup_${Date.now()}`, name, cost, status: 'need', isCustom: true },
    ]);
    setNewSupplyName('');
    setNewSupplyCost('');
    setShowAddSupply(false);
  };

  const handleMarkBoughtLogExpense = (item: SupplyChecklistItem) => {
    const preTax = Math.max(0, item.cost);
    const hstPaid = Math.round(preTax * 0.13 * 100) / 100;
    setState((prev) => ({
      ...prev,
      expenses: [
        {
          id: `exp_${Date.now()}`,
          date: todayISO(),
          vendor: 'Local Supply Store',
          description: item.name,
          preTaxCAD: preTax,
          hstPaidCAD: hstPaid,
          category: 'Supplies',
          linkedRef: nextRefCode,
        },
        ...prev.expenses,
      ],
      quoteDraft: {
        ...prev.quoteDraft,
        suppliesByTrade: {
          ...prev.quoteDraft.suppliesByTrade,
          [trade.id]: currentSupplies.map((s) =>
            s.id === item.id ? { ...s, status: 'have' } : s
          ),
        },
      },
    }));
    notify(`Logged "${item.name}" to Expenses (${nextRefCode})`);
  };

  const handleAddLineItem = (e: React.FormEvent) => {
    e.preventDefault();
    const desc = newLineDesc.trim();
    const amt = parseFloat(newLineAmount);
    if (!desc || !Number.isFinite(amt) || amt <= 0) return;
    const item: CustomLineItem = {
      id: `cli_${Date.now()}`,
      description: desc,
      amountCAD: Math.round(amt * 100) / 100,
      taxableHST: newLineTaxable,
    };
    updateDraft({
      customLineItems: [...state.quoteDraft.customLineItems, item],
    });
    setNewLineDesc('');
    setNewLineAmount('');
    setNewLineTaxable(true);
    setShowAddLineItem(false);
  };

  const handleAddScopeChip = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newChipLabel.trim();
    const addH = parseFloat(newChipHours) || 0;
    const addS = parseFloat(newChipSupplies) || 0;
    if (!label) return;
    const chip: ScopeChip = {
      id: `cchip_${Date.now()}`,
      label,
      addHours: Math.max(0, addH),
      addSupplies: Math.max(0, addS),
      isCustom: true,
    };
    setState((prev) => ({
      ...prev,
      customScopeChipsByTrade: {
        ...prev.customScopeChipsByTrade,
        [trade.id]: [...(prev.customScopeChipsByTrade[trade.id] || []), chip],
      },
    }));
    setNewChipLabel('');
    setNewChipHours('0.5');
    setNewChipSupplies('0');
    setShowAddScopeChip(false);
  };

  const handleDeleteScopeChip = (chipId: string) => {
    setState((prev) => ({
      ...prev,
      customScopeChipsByTrade: {
        ...prev.customScopeChipsByTrade,
        [trade.id]: (prev.customScopeChipsByTrade[trade.id] || []).filter((c) => c.id !== chipId),
      },
      quoteDraft: {
        ...prev.quoteDraft,
        activeScopeChipIds: prev.quoteDraft.activeScopeChipIds.filter((id) => id !== chipId),
      },
    }));
  };

  const toggleScopeChip = (chipId: string) => {
    const exists = state.quoteDraft.activeScopeChipIds.includes(chipId);
    updateDraft({
      activeScopeChipIds: exists
        ? state.quoteDraft.activeScopeChipIds.filter((id) => id !== chipId)
        : [...state.quoteDraft.activeScopeChipIds, chipId],
    });
  };

  const handleSaveBenchmarkEdit = (field: 'low' | 'typical' | 'high', val: number) => {
    const key = `${region.id}:${trade.id}`;
    setState((prev) => ({
      ...prev,
      manualBenchmarks: {
        ...prev.manualBenchmarks,
        [key]: {
          low: field === 'low' ? Math.max(0, val) : benchmarks.low,
          typical: field === 'typical' ? Math.max(0, val) : benchmarks.typical,
          high: field === 'high' ? Math.max(0, val) : benchmarks.high,
        },
      },
    }));
  };

  const handleLogSpotPrice = (e: React.FormEvent) => {
    e.preventDefault();
    const name = spotCompetitor.trim();
    const price = parseFloat(spotPrice);
    if (!name || !Number.isFinite(price) || price <= 0) return;
    setState((prev) => ({
      ...prev,
      spotPrices: [
        {
          id: `spot_${Date.now()}`,
          tradeId: trade.id,
          regionId: region.id,
          competitorName: name,
          priceCAD: Math.round(price * 100) / 100,
          unit: trade.benchmark.unit,
          note: spotNote.trim() || undefined,
          date: todayISO(),
        },
        ...prev.spotPrices,
      ],
    }));
    setSpotCompetitor('');
    setSpotPrice('');
    setSpotNote('');
    setShowSpotForm(false);
    notify('Saved local competitor spot price');
  };

  const updateTierOverride = (tierKey: TierKey, patch: Partial<AppState['quoteDraft']['tierOverrides']['basic']>) => {
    setState((prev) => ({
      ...prev,
      quoteDraft: {
        ...prev.quoteDraft,
        tierOverrides: {
          ...prev.quoteDraft.tierOverrides,
          [tierKey]: {
            ...prev.quoteDraft.tierOverrides[tierKey],
            ...patch,
          },
        },
      },
    }));
  };

  const buildSmsQuoteText = () => {
    const bp = state.businessProfile;
    const sender = bp.businessName.trim() || 'FairQuote ON Trade Services';
    const clientGreeting = state.quoteDraft.clientName.trim()
      ? `Hi ${state.quoteDraft.clientName.trim()},`
      : 'Hi there,';

    const defaultEnabled: Record<PaymentMethodKey, boolean> = {
      eTransfer: bp.paymentMethods.eTransfer.enabled,
      paypal: bp.paymentMethods.paypal.enabled,
      cash: bp.paymentMethods.cash.enabled,
      cheque: bp.paymentMethods.cheque.enabled,
      other: bp.paymentMethods.other.enabled,
    };
    const payLines = buildAcceptedPaymentInstructions(defaultEnabled, bp);

    const extrasText =
      state.quoteDraft.customLineItems.length > 0
        ? `\nIncluded Extras:\n${state.quoteDraft.customLineItems
            .map((li) => `- ${li.description}: ${formatCAD(li.amountCAD)}${li.taxableHST && state.hstRegistered ? ' + HST' : ''}`)
            .join('\n')}`
        : '';

    const optionsText = (['basic', 'standard', 'thorough'] as TierKey[])
      .map((k) => {
        const t = calc.tiers[k];
        const hstTag = state.hstRegistered ? ' (incl. 13% HST)' : ' (HST exempt / Small Supplier)';
        return `• ${t.label}: ${formatCAD(t.clientTotal)}${hstTag} — ${t.summary}`;
      })
      .join('\n');

    return `${clientGreeting}

Here is your 3-option quote from ${sender} for "${state.quoteDraft.jobTitle || trade.name}" (Ref ${nextRefCode}):

${optionsText}${extrasText}

${payLines.length > 0 ? `Accepted Payment Methods:\n${payLines.map((l) => `- ${l}`).join('\n')}\n` : ''}Reply with your preferred option (Basic, Standard, or Thorough) to confirm!${
      bp.phone.trim() ? `\nQuestions? Call/text ${bp.phone.trim()}` : ''
    }`;
  };

  const handleCopySms = async () => {
    try {
      await navigator.clipboard.writeText(buildSmsQuoteText());
      notify('Copied 3-tier SMS / WhatsApp quote');
    } catch {
      notify('Copy failed — use Printable View to copy manually');
    }
  };

  const handleSaveToInvoices = () => {
    if (!state.demoUnlocked && activeUnpaidCount >= 3) {
      setLimitAlert(true);
      return;
    }

    const tier = selectedTierData;
    const issue = todayISO();
    const due = addDaysISO(issue, 7);
    const bp = state.businessProfile;

    const lineItems = [
      {
        id: `ili_${Date.now()}_main`,
        description: `${state.quoteDraft.jobTitle || trade.name} (${tier.label} option · ${calc.effectiveHours}h)`,
        qty: 1,
        unitPriceCAD: tier.basePreTaxScope,
        taxableHST: true,
      },
      ...state.quoteDraft.customLineItems.map((ci) => ({
        id: `ili_${ci.id}`,
        description: ci.description,
        qty: 1,
        unitPriceCAD: ci.amountCAD,
        taxableHST: ci.taxableHST,
      })),
    ];

    const newInvoice: SavedInvoice = {
      id: `inv_${Date.now()}`,
      refCode: nextRefCode,
      tradeId: trade.id,
      regionId: region.id,
      tierKey: tier.key,
      tierLabel: tier.label,
      jobTitle: state.quoteDraft.jobTitle || trade.name,
      clientName: state.quoteDraft.clientName.trim() || 'Client',
      clientContact: '',
      jobAddress: bp.town || '',
      issueDate: issue,
      duePreset: 'net7',
      dueDate: due,
      lineItems,
      discountType: 'flat',
      discountValue: 0,
      applyHst: state.hstRegistered,
      clientNotes: bp.defaultPaymentNote,
      privateNotes: `Quoted ${calc.effectiveHours}h · ${state.quoteDraft.roundTripKm} km round trip · Target $${targetHourly}/hr net`,
      enabledPaymentMethods: {
        eTransfer: bp.paymentMethods.eTransfer.enabled,
        paypal: bp.paymentMethods.paypal.enabled,
        cash: bp.paymentMethods.cash.enabled,
        cheque: bp.paymentMethods.cheque.enabled,
        other: bp.paymentMethods.other.enabled,
      },
      payments: [],
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      savedInvoices: [newInvoice, ...prev.savedInvoices],
      nextRefSeq: prev.nextRefSeq + 1,
    }));
    setLimitAlert(false);
    notify(`Saved ${nextRefCode} to Invoices`);
  };

  const tradeSpotPrices = state.spotPrices.filter(
    (s) => s.tradeId === trade.id && s.regionId === region.id
  );

  const renderCompetitorFlag = (flag: 'under_low' | 'in_typical' | 'above_high') => {
    if (flag === 'under_low') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          Under local low
        </span>
      );
    }
    if (flag === 'above_high') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
          <TrendingUp className="h-3.5 w-3.5 shrink-0 text-slate-600" />
          Above local high
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
        In typical band
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {feedbackBanner && (
        <div
          role="status"
          className="no-print flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900"
        >
          <span>{feedbackBanner}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="p-1 text-emerald-700 hover:text-emerald-900"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {limitAlert && (
        <div className="no-print rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div className="flex-1">
              <p className="font-semibold">Free preview limit reached (3 active unpaid quotes)</p>
              <p className="mt-1 text-xs text-amber-900">
                Mark an existing invoice Paid or enable the Demo Unlock toggle on the Tax Radar tab to save unlimited active quotes.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onGoToTab('tax')}
                  className="min-h-[44px] rounded-xl bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800"
                >
                  Open Tax Radar Unlock
                </button>
                <button
                  type="button"
                  onClick={() => onGoToTab('invoices')}
                  className="min-h-[44px] rounded-xl border border-amber-400 bg-white px-3.5 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100"
                >
                  View Unpaid Invoices
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN: JOB INPUTS, TEMPLATES, SUPPLIES, CUSTOM LINE ITEMS */}
        <div className="space-y-6 lg:col-span-6">
          {/* Starter Job Templates + Custom Template Inline Form */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Job Templates
                </h2>
                <p className="text-xs text-slate-500">
                  {trade.name} · Tap a card to pre-fill hours & scope
                </p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {allTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="group relative flex items-stretch rounded-xl border border-slate-200 bg-slate-50/70 transition-colors hover:border-emerald-600 hover:bg-emerald-50/40"
                >
                  <button
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className="min-h-[48px] flex-1 px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-emerald-700 rounded-xl"
                  >
                    <div className="text-sm font-semibold text-slate-900">{tpl.title}</div>
                    <div className="mt-0.5 text-xs text-slate-600 tabular-nums">
                      {tpl.defaultHours} hrs
                      {typeof tpl.defaultRoundTripKm === 'number' && ` · ${tpl.defaultRoundTripKm} km`}
                      {tpl.note ? ` · ${tpl.note}` : ''}
                    </div>
                  </button>
                  {tpl.isCustom && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      aria-label={`Delete template ${tpl.title}`}
                      className="min-w-[44px] flex items-center justify-center text-slate-400 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-3">
              {!showAddTemplate ? (
                <button
                  type="button"
                  onClick={() => setShowAddTemplate(true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-700 hover:text-emerald-800"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Custom Job Template</span>
                </button>
              ) : (
                <form
                  onSubmit={handleAddTemplate}
                  className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                >
                  <div className="text-xs font-semibold text-slate-800">
                    New Custom Job Template ({trade.name})
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={tplTitle}
                      onChange={(e) => setTplTitle(e.target.value)}
                      placeholder="Template title (e.g. Deck Wash)"
                      className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 sm:col-span-2"
                    />
                    <label className="block">
                      <span className="text-xs text-slate-600">Default hours</span>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        required
                        value={tplHours}
                        onChange={(e) => setTplHours(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs text-slate-600">Round-trip km (optional)</span>
                      <input
                        type="number"
                        min="0"
                        value={tplKm}
                        onChange={(e) => setTplKm(e.target.value)}
                        placeholder={String(region.defaultRoundTripKm)}
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums"
                      />
                    </label>
                    <input
                      type="text"
                      value={tplNote}
                      onChange={(e) => setTplNote(e.target.value)}
                      placeholder="Short scope note (optional)"
                      className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm sm:col-span-2"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="min-h-[44px] rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      Save Template
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddTemplate(false)}
                      className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>

          {/* Job Details, Hours, Net Target, Mileage & Tax Yardstick */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900">
                Job Inputs & Profit Targets
              </h2>
              <button
                type="button"
                onClick={handleResetRegionDefaults}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-emerald-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset region defaults</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Job Title</span>
                <input
                  type="text"
                  value={state.quoteDraft.jobTitle}
                  onChange={(e) => updateDraft({ jobTitle: e.target.value })}
                  placeholder="e.g. 3-Bed Spring Clean"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-600">Client Name (optional)</span>
                <input
                  type="text"
                  value={state.quoteDraft.clientName}
                  onChange={(e) => updateDraft({ clientName: e.target.value })}
                  placeholder="e.g. Sarah Jenkins"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </label>
            </div>

            {/* Hours Stepper + Minimum Call-Out */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-800">Estimated Hours</div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    Effective billed hours: <strong className="text-slate-900">{calc.effectiveHours} hrs</strong>
                    {extraScopeHours > 0 && ` (+${extraScopeHours}h add-ons)`}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft({
                        estimatedHours: Math.max(0.5, state.quoteDraft.estimatedHours - 0.5),
                      })
                    }
                    aria-label="Decrease hours by 0.5"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-16 text-center font-mono text-base font-bold text-slate-900 tabular-nums">
                    {state.quoteDraft.estimatedHours.toFixed(1)}h
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft({
                        estimatedHours: state.quoteDraft.estimatedHours + 0.5,
                      })
                    }
                    aria-label="Increase hours by 0.5"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 border-t border-slate-200 pt-2.5">
                <span className="text-xs font-medium text-slate-700">
                  Enforce {trade.minCalloutHours}-hr minimum call-out floor
                </span>
                <input
                  type="checkbox"
                  checked={state.quoteDraft.minCalloutEnabled}
                  onChange={(e) => updateDraft({ minCalloutEnabled: e.target.checked })}
                  className="h-5 w-5 rounded border-slate-300 accent-emerald-700"
                />
              </label>
            </div>

            {/* Target Net Take-Home & Tax Set-Aside */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">
                  Target Net Take-Home ($/hr)
                </span>
                <input
                  type="number"
                  min="10"
                  step="1"
                  value={targetHourly}
                  onChange={(e) => handleHourlyChange(parseFloat(e.target.value) || 1)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                />
                <span className="mt-1 block text-[11px] text-slate-500">
                  Region-scaled starting estimate: ${Math.round(trade.suggestedHourly * region.multiplier)}/hr
                </span>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-600">
                  Tax & CPP Set-Aside (%)
                </span>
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
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                />
                <span className="mt-1 block text-[11px] text-slate-500">
                  Grossed up into labor so you keep ${targetHourly}/hr after tax
                </span>
              </label>
            </div>

            {/* Round-Trip Travel & Vehicle Yardstick */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Round-Trip Distance (km)</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={state.quoteDraft.roundTripKm}
                    onChange={(e) =>
                      updateDraft({ roundTripKm: Math.max(0, parseFloat(e.target.value) || 0) })
                    }
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm font-semibold text-slate-900 tabular-nums"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-600">
                    Vehicle Yardstick ($/km)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={state.vehicleKmRate}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        vehicleKmRate: Math.max(0, parseFloat(e.target.value) || 0),
                      }))
                    }
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm font-semibold text-slate-900 tabular-nums"
                  />
                </label>
              </div>

              <div>
                <div className="text-[11px] font-medium text-slate-500">
                  Quick-tap routes ({region.shortLabel}) · Vehicle cost in quote: <strong className="font-mono text-slate-800 tabular-nums">{formatCAD(calc.vehicleCost)}</strong>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {allRoutes.map((route) => {
                    const active = state.quoteDraft.roundTripKm === route.km;
                    return (
                      <button
                        key={route.id}
                        type="button"
                        onClick={() => updateDraft({ roundTripKm: route.km })}
                        className={`min-h-[38px] rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-emerald-700 bg-emerald-700 text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-600'
                        }`}
                      >
                        {route.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-slate-500">
                Note: Prescribed CRA $/km rates are used here as an internal quoting yardstick. On CRA Form T2125, sole proprietors deduct actual prorated fuel, insurance, maintenance, and lease/CCA receipts based on business-use km.
              </p>
            </div>
          </section>

          {/* Scope-Creep Add-On Chips + Custom Chip Form */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Scope-Creep Add-Ons
              </h2>
              <p className="text-xs text-slate-500">
                Tap extras clients request on-site to adjust hours & supplies before quoting
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {allScopeChips.map((chip) => {
                const active = state.quoteDraft.activeScopeChipIds.includes(chip.id);
                return (
                  <div key={chip.id} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => toggleScopeChip(chip.id)}
                      className={`min-h-[44px] inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold transition-colors ${
                        chip.isCustom ? 'rounded-l-xl' : 'rounded-xl'
                      } ${
                        active
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-slate-300 bg-slate-50 text-slate-800 hover:border-emerald-600'
                      }`}
                    >
                      <span>{chip.label}</span>
                      <span className={`font-mono tabular-nums ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                        {chip.addHours > 0 ? `+${chip.addHours}h` : ''}
                        {chip.addHours > 0 && chip.addSupplies > 0 ? '/' : ''}
                        {chip.addSupplies > 0 ? `+$${chip.addSupplies}` : ''}
                      </span>
                    </button>
                    {chip.isCustom && (
                      <button
                        type="button"
                        onClick={() => handleDeleteScopeChip(chip.id)}
                        aria-label={`Delete scope chip ${chip.label}`}
                        className="min-h-[44px] min-w-[36px] flex items-center justify-center rounded-r-xl border border-l-0 border-slate-300 bg-white text-slate-400 hover:text-red-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}

              {!showAddScopeChip && (
                <button
                  type="button"
                  onClick={() => setShowAddScopeChip(true)}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-700 hover:text-emerald-800"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Scope Chip</span>
                </button>
              )}
            </div>

            {showAddScopeChip && (
              <form
                onSubmit={handleAddScopeChip}
                className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={newChipLabel}
                    onChange={(e) => setNewChipLabel(e.target.value)}
                    placeholder="Add-on label (e.g. Baseboards)"
                    className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm sm:col-span-3"
                  />
                  <label className="block">
                    <span className="text-xs text-slate-600">Extra Hours</span>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={newChipHours}
                      onChange={(e) => setNewChipHours(e.target.value)}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-slate-600">Extra Supplies ($)</span>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={newChipSupplies}
                      onChange={(e) => setNewChipSupplies(e.target.value)}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums"
                    />
                  </label>
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Save Chip
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddScopeChip(false)}
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Job Supply Checklist */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Job Supply Checklist
                </h2>
                <p className="text-xs text-slate-500">
                  Items marked &ldquo;Need to buy&rdquo; add cost{state.hstRegistered ? ' (pre-tax, HST claimed as ITC)' : ' + 13% HST'}
                </p>
              </div>
              <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                {formatCAD(calc.suppliesOutOfPocket)}
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {currentSupplies.map((item) => {
                const isNeed = item.status === 'need';
                return (
                  <div key={item.id} className="py-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900">{item.name}</div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        Est. ${item.cost.toFixed(2)} pre-tax
                        {!state.hstRegistered && ` · $${(item.cost * 1.13).toFixed(2)} w/ HST`}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateSuppliesForTrade((list) =>
                            list.map((s) =>
                              s.id === item.id
                                ? { ...s, status: isNeed ? 'have' : 'need' }
                                : s
                            )
                          )
                        }
                        className={`min-h-[44px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          isNeed
                            ? 'border-amber-400 bg-amber-50 text-amber-900'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {isNeed ? 'Need to buy' : 'Have on hand'}
                      </button>
                      {isNeed && (
                        <button
                          type="button"
                          onClick={() => handleMarkBoughtLogExpense(item)}
                          className="min-h-[44px] rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          Mark bought → Log expense
                        </button>
                      )}
                      {item.isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            updateSuppliesForTrade((list) => list.filter((s) => s.id !== item.id))
                          }
                          aria-label={`Remove ${item.name}`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {!showAddSupply ? (
              <button
                type="button"
                onClick={() => setShowAddSupply(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-700 hover:text-emerald-800"
              >
                <Plus className="h-4 w-4" />
                <span>Add supply</span>
              </button>
            ) : (
              <form
                onSubmit={handleAddSupply}
                className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row"
              >
                <input
                  type="text"
                  required
                  value={newSupplyName}
                  onChange={(e) => setNewSupplyName(e.target.value)}
                  placeholder="Supply item name"
                  className="min-h-[44px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={newSupplyCost}
                  onChange={(e) => setNewSupplyCost(e.target.value)}
                  placeholder="$ CAD"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums sm:w-28"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddSupply(false)}
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Custom Line Items & Extras */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Custom Line Items & Extras
              </h2>
              <p className="text-xs text-slate-500">
                Pass-through fees or fixed add-ons carried directly to SMS quote, print view, and invoice
              </p>
            </div>

            {state.quoteDraft.customLineItems.length > 0 && (
              <div className="divide-y divide-slate-100">
                {state.quoteDraft.customLineItems.map((li) => (
                  <div key={li.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900">{li.description}</div>
                      <div className="text-xs text-slate-500">
                        {li.taxableHST ? 'Taxable (13% HST when registered)' : 'HST-exempt line item'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatCAD(li.amountCAD)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft({
                            customLineItems: state.quoteDraft.customLineItems.filter(
                              (x) => x.id !== li.id
                            ),
                          })
                        }
                        aria-label={`Delete line item ${li.description}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!showAddLineItem ? (
              <button
                type="button"
                onClick={() => setShowAddLineItem(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-700 hover:text-emerald-800"
              >
                <Plus className="h-4 w-4" />
                <span>Add Item</span>
              </button>
            ) : (
              <form
                onSubmit={handleAddLineItem}
                className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={newLineDesc}
                    onChange={(e) => setNewLineDesc(e.target.value)}
                    placeholder="Description (e.g. Dump fee)"
                    className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm sm:col-span-2"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={newLineAmount}
                    onChange={(e) => setNewLineAmount(e.target.value)}
                    placeholder="Amount ($)"
                    className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums"
                  />
                </div>
                <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={newLineTaxable}
                    onChange={(e) => setNewLineTaxable(e.target.checked)}
                    className="h-4 w-4 accent-emerald-700"
                  />
                  <span>Taxable for 13% Ontario HST (when HST-registered)</span>
                </label>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white"
                  >
                    Add Line Item
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddLineItem(false)}
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: 3-TIER QUOTE BUILDER, COMPETITOR CHECK, T2125 PROMPTS */}
        <div className="space-y-6 lg:col-span-6">
          {/* 3-Tier Quote Builder */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  3-Tier Quote Options
                </h2>
                <p className="text-xs text-slate-500">
                  Tap a tier to select for Save/Invoice · Edit to customize or lock price
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-slate-600">
                Next Ref: {nextRefCode}
              </span>
            </div>

            <div className="space-y-3">
              {(['basic', 'standard', 'thorough'] as TierKey[]).map((key) => {
                const tier = calc.tiers[key];
                const isSelected = state.quoteDraft.selectedTier === key;
                const isEditingThis = editingTier === key;

                return (
                  <div
                    key={key}
                    className={`rounded-2xl border p-4 transition-colors ${
                      isSelected
                        ? 'border-emerald-700 bg-emerald-50/35'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => updateDraft({ selectedTier: key })}
                        className="flex-1 text-left focus-visible:outline-2 focus-visible:outline-emerald-700 rounded-lg"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-base font-bold text-slate-900">
                            {tier.label}
                          </span>
                          <span className="text-xs font-medium text-slate-500 tabular-nums">
                            {tier.isLocked
                              ? 'Custom price'
                              : `${tier.multiplier.toFixed(2)}×`}
                          </span>
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800">
                              <Check className="h-3.5 w-3.5" />
                              Selected
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{tier.summary}</p>
                      </button>

                      <div className="text-right shrink-0">
                        <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                          {formatCAD(tier.clientTotal)}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {state.hstRegistered
                            ? `Incl. ${formatCAD(tier.hstAmount)} HST`
                            : 'No HST (Small Supplier)'}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5">
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="text-slate-700 tabular-nums">
                          Net take-home:{' '}
                          <strong
                            className={`font-mono ${
                              tier.netTakeHomePerHr < targetHourly * 0.85
                                ? 'text-amber-800'
                                : 'text-emerald-800'
                            }`}
                          >
                            {formatCAD(tier.netTakeHomePerHr)}/hr
                          </strong>
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        {renderCompetitorFlag(tier.competitorFlag)}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {tier.isLocked && (
                          <button
                            type="button"
                            onClick={() => updateTierOverride(key, { lockedPriceCAD: null })}
                            className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Reset to formula
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingTier(isEditingThis ? null : key)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>{isEditingThis ? 'Done' : 'Edit'}</span>
                        </button>
                      </div>
                    </div>

                    {isEditingThis && (
                      <div className="mt-3 grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="text-xs font-medium text-slate-600">Tier Label</span>
                          <input
                            type="text"
                            value={state.quoteDraft.tierOverrides[key]?.label ?? tier.label}
                            onChange={(e) => updateTierOverride(key, { label: e.target.value })}
                            className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                          />
                        </label>

                        <label className="block">
                          <span className="text-xs font-medium text-slate-600">
                            Multiplier (when unlocked)
                          </span>
                          <input
                            type="number"
                            step="0.05"
                            min="0.2"
                            value={state.quoteDraft.tierOverrides[key]?.multiplier ?? tier.multiplier}
                            onChange={(e) =>
                              updateTierOverride(key, {
                                multiplier: parseFloat(e.target.value) || 1,
                              })
                            }
                            className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums"
                          />
                        </label>

                        <label className="block sm:col-span-2">
                          <span className="text-xs font-medium text-slate-600">
                            What&rsquo;s included summary
                          </span>
                          <input
                            type="text"
                            value={state.quoteDraft.tierOverrides[key]?.summary ?? tier.summary}
                            onChange={(e) => updateTierOverride(key, { summary: e.target.value })}
                            className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                          />
                        </label>

                        <label className="block sm:col-span-2">
                          <span className="text-xs font-medium text-slate-600">
                            Exact Locked CAD Price Override (pre-tax subtotal; clears formula)
                          </span>
                          <div className="mt-1 flex gap-2">
                            <input
                              type="number"
                              step="1"
                              min="0"
                              placeholder="Leave blank to use formula"
                              value={
                                state.quoteDraft.tierOverrides[key]?.lockedPriceCAD ?? ''
                              }
                              onChange={(e) => {
                                const v = e.target.value;
                                updateTierOverride(key, {
                                  lockedPriceCAD: v === '' ? null : Math.max(0, parseFloat(v) || 0),
                                });
                              }}
                              className="min-h-[44px] flex-1 rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums"
                            />
                            {tier.isLocked && (
                              <button
                                type="button"
                                onClick={() => updateTierOverride(key, { lockedPriceCAD: null })}
                                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
                              >
                                Unlock
                              </button>
                            )}
                          </div>
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Primary Quote Actions */}
            <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={handleCopySms}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-900 hover:bg-slate-50"
              >
                <Copy className="h-4 w-4 text-emerald-700" />
                <span>Copy SMS / WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => setShowPrintableModal(true)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-900 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4 text-slate-700" />
                <span>Printable View</span>
              </button>

              <button
                type="button"
                onClick={handleSaveToInvoices}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <BookmarkCheck className="h-4 w-4" />
                <span>Save Quote to Invoices</span>
              </button>
            </div>
          </section>

          {/* Local Competitor Price Check & Spot Price Logger */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Local Competitor Price Check
                </h2>
                <p className="text-xs text-slate-500">
                  {region.shortLabel} · {trade.benchmark.note || 'Editable starting estimate'} ({trade.benchmark.unit})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingBenchmarks((v) => !v)}
                className="min-h-[36px] rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {editingBenchmarks ? 'Close edit' : 'Edit benchmarks'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
              <div>
                <div className="text-[11px] font-medium text-slate-500">Low</div>
                <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatCADWhole(benchmarks.low)}
                </div>
              </div>
              <div className="border-x border-slate-200">
                <div className="text-[11px] font-medium text-slate-500">Typical</div>
                <div className="mt-0.5 font-mono text-base font-bold text-emerald-800 tabular-nums">
                  {formatCADWhole(benchmarks.typical)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500">High</div>
                <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatCADWhole(benchmarks.high)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 tabular-nums">
                Your <strong>{selectedTierData.label}</strong> quote compares at{' '}
                <strong className="font-mono text-slate-900">
                  {formatCAD(selectedTierData.competitorMetricValue)} {trade.benchmark.unit}
                </strong>
              </span>
              {renderCompetitorFlag(selectedTierData.competitorFlag)}
            </div>

            {trade.secondaryBenchmark && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                <span>
                  {trade.secondaryBenchmark.label}:{' '}
                  <strong className="font-mono tabular-nums">
                    ${Math.round(trade.secondaryBenchmark.low * region.multiplier)} / $
                    {Math.round(trade.secondaryBenchmark.typical * region.multiplier)} / $
                    {Math.round(trade.secondaryBenchmark.high * region.multiplier)}
                  </strong>{' '}
                  ({trade.secondaryBenchmark.unit})
                </span>
                {renderCompetitorFlag(
                  classifyBenchmark(selectedTierData.preTaxSubtotal, {
                    low: Math.round(trade.secondaryBenchmark.low * region.multiplier),
                    typical: Math.round(trade.secondaryBenchmark.typical * region.multiplier),
                    high: Math.round(trade.secondaryBenchmark.high * region.multiplier),
                  })
                )}
              </div>
            )}

            {editingBenchmarks && (
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                {(['low', 'typical', 'high'] as const).map((field) => (
                  <label key={field} className="block">
                    <span className="text-[11px] font-medium capitalize text-slate-600">
                      {field} ($)
                    </span>
                    <input
                      type="number"
                      min="1"
                      value={benchmarks[field]}
                      onChange={(e) =>
                        handleSaveBenchmarkEdit(field, parseFloat(e.target.value) || 0)
                      }
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-sm tabular-nums"
                    />
                  </label>
                ))}
              </div>
            )}

            {/* Competitor Spot Price Logger */}
            <div className="border-t border-slate-100 pt-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Local Competitor Spot Prices ({tradeSpotPrices.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowSpotForm((v) => !v)}
                  className="min-h-[36px] text-xs font-semibold text-emerald-800 hover:underline"
                >
                  {showSpotForm ? 'Cancel' : '+ Log spot price'}
                </button>
              </div>

              {showSpotForm && (
                <form
                  onSubmit={handleLogSpotPrice}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3"
                >
                  <input
                    type="text"
                    required
                    value={spotCompetitor}
                    onChange={(e) => setSpotCompetitor(e.target.value)}
                    placeholder="Competitor / Facebook listing"
                    className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-xs sm:col-span-2"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={spotPrice}
                    onChange={(e) => setSpotPrice(e.target.value)}
                    placeholder={`$ ${trade.benchmark.unit}`}
                    className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs tabular-nums"
                  />
                  <input
                    type="text"
                    value={spotNote}
                    onChange={(e) => setSpotNote(e.target.value)}
                    placeholder="Optional note (e.g. cash only, excludes oven)"
                    className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-xs sm:col-span-2"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white"
                  >
                    Save Spot Price
                  </button>
                </form>
              )}

              {tradeSpotPrices.length > 0 && (
                <div className="divide-y divide-slate-100">
                  {tradeSpotPrices.map((sp) => (
                    <div key={sp.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-800">{sp.competitorName}</span>
                        <span className="text-slate-500">
                          {' '}
                          · {sp.date}
                          {sp.note ? ` · ${sp.note}` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatCAD(sp.priceCAD)} {sp.unit}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              spotPrices: prev.spotPrices.filter((x) => x.id !== sp.id),
                            }))
                          }
                          aria-label="Delete spot price"
                          className="p-1.5 text-slate-400 hover:text-red-700"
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

          {/* CRA Form T2125 Trade Deductible Checklist */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <button
              type="button"
              onClick={() => setShowT2125Panel((v) => !v)}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left"
            >
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  CRA Form T2125 Deductible Checklist
                </h2>
                <p className="text-xs text-slate-500">
                  4 common tax write-offs for {trade.name}
                </p>
              </div>
              {showT2125Panel ? (
                <ChevronUp className="h-5 w-5 text-slate-500" />
              ) : (
                <ChevronDown className="h-5 w-5 text-slate-500" />
              )}
            </button>

            {showT2125Panel && (
              <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-700">
                {trade.t2125Prompts.map((prompt, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                    <span>{prompt}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* PRINTABLE QUOTE MODAL */}
      {showPrintableModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs print:static print:bg-white print:p-0"
          role="dialog"
          aria-modal="true"
          aria-label="Printable Quote View"
        >
          <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl print-sheet">
            <div className="no-print mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="font-display text-base font-bold text-slate-900">
                Printable Quote Preview
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Printer className="h-4 w-4" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintableModal(false)}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 text-slate-700"
                  aria-label="Close printable view"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-5 text-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h1 className="font-display text-2xl font-bold">
                    {state.businessProfile.businessName.trim() || 'FairQuote ON Trade Estimate'}
                  </h1>
                  <p className="mt-1 text-xs text-slate-600">
                    {[
                      state.businessProfile.town,
                      state.businessProfile.phone,
                      state.hstRegistered && state.businessProfile.hstNumber
                        ? `HST # ${state.businessProfile.hstNumber}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <div className="text-right text-xs">
                  <div className="font-mono font-bold text-sm">QUOTE {nextRefCode}</div>
                  <div className="text-slate-600">Date: {todayISO()}</div>
                  <div className="text-slate-600">Region: {region.shortLabel}</div>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-500">Prepared For</div>
                <div className="text-base font-bold">
                  {state.quoteDraft.clientName.trim() || 'Valued Client'}
                </div>
                <div className="text-sm text-slate-700">
                  Job: {state.quoteDraft.jobTitle || trade.name} ({calc.effectiveHours} est. hours)
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(['basic', 'standard', 'thorough'] as TierKey[]).map((k) => {
                  const t = calc.tiers[k];
                  return (
                    <div
                      key={k}
                      className={`rounded-xl border p-3.5 ${
                        state.quoteDraft.selectedTier === k
                          ? 'border-emerald-700 bg-emerald-50/40'
                          : 'border-slate-200'
                      }`}
                    >
                      <div className="font-display text-sm font-bold">{t.label}</div>
                      <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                        {formatCAD(t.clientTotal)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {state.hstRegistered ? `Incl. ${formatCAD(t.hstAmount)} HST` : 'No HST charged'}
                      </div>
                      <p className="mt-2 text-xs text-slate-700">{t.summary}</p>
                    </div>
                  );
                })}
              </div>

              {state.quoteDraft.customLineItems.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-slate-600">Included Line Items</div>
                  <ul className="mt-1.5 divide-y divide-slate-200 border-y border-slate-200 text-xs">
                    {state.quoteDraft.customLineItems.map((li) => (
                      <li key={li.id} className="flex justify-between py-2">
                        <span>{li.description}</span>
                        <span className="font-mono font-semibold tabular-nums">
                          {formatCAD(li.amountCAD)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                <div className="font-semibold text-slate-900">Accepted Payment Methods</div>
                <ul className="mt-1 space-y-0.5">
                  {buildAcceptedPaymentInstructions(
                    {
                      eTransfer: state.businessProfile.paymentMethods.eTransfer.enabled,
                      paypal: state.businessProfile.paymentMethods.paypal.enabled,
                      cash: state.businessProfile.paymentMethods.cash.enabled,
                      cheque: state.businessProfile.paymentMethods.cheque.enabled,
                      other: state.businessProfile.paymentMethods.other.enabled,
                    },
                    state.businessProfile
                  ).map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
