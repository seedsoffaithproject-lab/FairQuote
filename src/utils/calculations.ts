import {
  BusinessProfile,
  CustomLineItem,
  ExpenseRecord,
  InvoiceLineItem,
  LoggedTrip,
  PaymentMethodKey,
  RegionPreset,
  SavedInvoice,
  SupplyChecklistItem,
  T2125Category,
  TierKey,
  TierOverride,
  TradePreset,
} from '../types';

export const ONTARIO_HST_RATE = 0.13;

export function formatCAD(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency: 'CAD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatCADWhole(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency: 'CAD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(safe));
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatRefCode(seq: number): string {
  return `FQ-2026-${String(Math.max(1, seq)).padStart(3, '0')}`;
}

export function getScaledHourlyTarget(
  trade: TradePreset,
  region: RegionPreset,
  customHourlyTargets: Record<string, number>
): number {
  const key = `${region.id}:${trade.id}`;
  if (typeof customHourlyTargets[key] === 'number' && Number.isFinite(customHourlyTargets[key])) {
    return customHourlyTargets[key];
  }
  return Math.round(trade.suggestedHourly * region.multiplier);
}

export function getEffectiveBenchmarks(
  trade: TradePreset,
  region: RegionPreset,
  manualBenchmarks: Record<string, { low: number; typical: number; high: number }>
): { low: number; typical: number; high: number; isManual: boolean } {
  const key = `${region.id}:${trade.id}`;
  const manual = manualBenchmarks[key];
  if (manual) {
    return { ...manual, isManual: true };
  }
  return {
    low: Math.round(trade.benchmark.low * region.multiplier),
    typical: Math.round(trade.benchmark.typical * region.multiplier),
    high: Math.round(trade.benchmark.high * region.multiplier),
    isManual: false,
  };
}

export interface TierCalculationResult {
  key: TierKey;
  label: string;
  summary: string;
  multiplier: number;
  isLocked: boolean;
  lockedPriceCAD: number | null;
  basePreTaxScope: number;
  customItemsTaxable: number;
  customItemsNonTaxable: number;
  preTaxSubtotal: number;
  hstAmount: number;
  clientTotal: number;
  netTakeHomeCAD: number;
  netTakeHomePerHr: number;
  effectiveHourlyForBenchmark: number;
  competitorMetricValue: number;
  competitorFlag: 'under_low' | 'in_typical' | 'above_high';
}

export interface QuoteCalculationInput {
  trade: TradePreset;
  region: RegionPreset;
  estimatedHours: number;
  minCalloutEnabled: boolean;
  targetNetHourly: number;
  roundTripKm: number;
  vehicleKmRate: number;
  taxSetAsidePct: number;
  hstRegistered: boolean;
  supplies: SupplyChecklistItem[];
  customLineItems: CustomLineItem[];
  tierOverrides: Record<TierKey, TierOverride>;
  benchmarks: { low: number; typical: number; high: number };
  extraScopeHours: number;
  extraScopeSupplies: number;
}

const DEFAULT_TIER_META: Record<TierKey, { label: string; summary: string; multiplier: number }> = {
  basic: {
    label: 'Basic',
    summary: 'Core essentials, streamlined scope',
    multiplier: 0.85,
  },
  standard: {
    label: 'Standard',
    summary: 'Full standard scope + reliability buffer',
    multiplier: 1.0,
  },
  thorough: {
    label: 'Thorough',
    summary: 'Priority finish, detail pass & extra care',
    multiplier: 1.25,
  },
};

export function classifyBenchmark(
  value: number,
  benchmarks: { low: number; typical: number; high: number }
): 'under_low' | 'in_typical' | 'above_high' {
  if (value < benchmarks.low) return 'under_low';
  if (value > benchmarks.high) return 'above_high';
  return 'in_typical';
}

export function calculateQuoteTiers(input: QuoteCalculationInput): {
  effectiveHours: number;
  suppliesOutOfPocket: number;
  vehicleCost: number;
  standardTargetGrossLabor: number;
  tiers: Record<TierKey, TierCalculationResult>;
} {
  const rawHours = Math.max(0.5, input.estimatedHours + input.extraScopeHours);
  const effectiveHours = input.minCalloutEnabled
    ? Math.max(rawHours, input.trade.minCalloutHours)
    : rawHours;

  const needToBuySum = input.supplies
    .filter((s) => s.status === 'need')
    .reduce((acc, s) => acc + Math.max(0, s.cost), 0);

  const rawSuppliesTotal = needToBuySum + Math.max(0, input.extraScopeSupplies);
  // If NOT HST-registered, HST paid on supplies is an unrecoverable out-of-pocket cost
  const suppliesOutOfPocket = round2(
    input.hstRegistered ? rawSuppliesTotal : rawSuppliesTotal * (1 + ONTARIO_HST_RATE)
  );

  const vehicleCost = round2(Math.max(0, input.roundTripKm) * Math.max(0, input.vehicleKmRate));

  const safeTaxRate = Math.min(70, Math.max(0, input.taxSetAsidePct)) / 100;
  const targetNetLabor = effectiveHours * Math.max(0, input.targetNetHourly);
  const standardTargetGrossLabor = round2(targetNetLabor / (1 - safeTaxRate || 1));

  const baseStandardPreTax = round2(standardTargetGrossLabor + suppliesOutOfPocket + vehicleCost);

  const customItemsTaxable = round2(
    input.customLineItems
      .filter((item) => item.taxableHST)
      .reduce((acc, item) => acc + Math.max(0, item.amountCAD), 0)
  );
  const customItemsNonTaxable = round2(
    input.customLineItems
      .filter((item) => !item.taxableHST)
      .reduce((acc, item) => acc + Math.max(0, item.amountCAD), 0)
  );

  const tiers = {} as Record<TierKey, TierCalculationResult>;

  (['basic', 'standard', 'thorough'] as TierKey[]).forEach((key) => {
    const def = DEFAULT_TIER_META[key];
    const ov = input.tierOverrides[key] || {};
    const label = (ov.label ?? def.label).trim() || def.label;
    const summary = (ov.summary ?? def.summary).trim() || def.summary;
    const multiplier =
      typeof ov.multiplier === 'number' && Number.isFinite(ov.multiplier) && ov.multiplier > 0
        ? ov.multiplier
        : def.multiplier;

    const isLocked = typeof ov.lockedPriceCAD === 'number' && Number.isFinite(ov.lockedPriceCAD) && ov.lockedPriceCAD >= 0;

    let basePreTaxScope: number;
    let preTaxSubtotal: number;
    let hstAmount: number;
    let clientTotal: number;

    if (isLocked) {
      // Exact locked CAD price override sets the client-facing pre-tax total (or client total when not HST-registered)
      preTaxSubtotal = round2(ov.lockedPriceCAD!);
      basePreTaxScope = round2(Math.max(0, preTaxSubtotal - customItemsTaxable - customItemsNonTaxable));
      if (input.hstRegistered) {
        // Apply 13% HST to base scope + taxable custom items
        const taxablePortion = Math.max(0, preTaxSubtotal - customItemsNonTaxable);
        hstAmount = round2(taxablePortion * ONTARIO_HST_RATE);
        clientTotal = round2(preTaxSubtotal + hstAmount);
      } else {
        hstAmount = 0;
        clientTotal = preTaxSubtotal;
      }
    } else {
      basePreTaxScope = round2(baseStandardPreTax * multiplier);
      preTaxSubtotal = round2(basePreTaxScope + customItemsTaxable + customItemsNonTaxable);
      if (input.hstRegistered) {
        hstAmount = round2((basePreTaxScope + customItemsTaxable) * ONTARIO_HST_RATE);
        clientTotal = round2(preTaxSubtotal + hstAmount);
      } else {
        hstAmount = 0;
        clientTotal = preTaxSubtotal;
      }
    }

    // Net take-home after covering out-of-pocket supplies, vehicle yardstick, and tax set-aside
    const profitBeforeTax = preTaxSubtotal - suppliesOutOfPocket - vehicleCost;
    const netTakeHomeCAD = round2(
      profitBeforeTax > 0 ? profitBeforeTax * (1 - safeTaxRate) : profitBeforeTax
    );
    const netTakeHomePerHr = round2(effectiveHours > 0 ? netTakeHomeCAD / effectiveHours : 0);

    // Competitor comparison: per visit vs per hr
    const effectiveHourlyForBenchmark = round2(
      effectiveHours > 0 ? basePreTaxScope / effectiveHours : basePreTaxScope
    );
    const competitorMetricValue =
      input.trade.benchmark.unit === 'per visit' ? preTaxSubtotal : effectiveHourlyForBenchmark;
    const competitorFlag = classifyBenchmark(competitorMetricValue, input.benchmarks);

    tiers[key] = {
      key,
      label,
      summary,
      multiplier,
      isLocked,
      lockedPriceCAD: isLocked ? ov.lockedPriceCAD! : null,
      basePreTaxScope,
      customItemsTaxable,
      customItemsNonTaxable,
      preTaxSubtotal,
      hstAmount,
      clientTotal,
      netTakeHomeCAD,
      netTakeHomePerHr,
      effectiveHourlyForBenchmark,
      competitorMetricValue,
      competitorFlag,
    };
  });

  return {
    effectiveHours,
    suppliesOutOfPocket,
    vehicleCost,
    standardTargetGrossLabor,
    tiers,
  };
}

export interface InvoiceFinancials {
  rawSubtotal: number;
  discountAmount: number;
  netPreTaxSubtotal: number;
  hstAmount: number;
  grandTotal: number;
  paidTotal: number;
  remainingBalance: number;
  paidRatio: number;
  status: 'paid' | 'overdue' | 'deposit' | 'unpaid';
}

export function calculateInvoiceFinancials(invoice: SavedInvoice): InvoiceFinancials {
  const rawSubtotal = round2(
    invoice.lineItems.reduce((acc, item) => acc + Math.max(0, item.qty) * Math.max(0, item.unitPriceCAD), 0)
  );

  const rawDiscount =
    invoice.discountType === 'percent'
      ? rawSubtotal * (Math.min(100, Math.max(0, invoice.discountValue)) / 100)
      : Math.max(0, invoice.discountValue);
  const discountAmount = round2(Math.min(rawSubtotal, rawDiscount));

  const netPreTaxSubtotal = round2(Math.max(0, rawSubtotal - discountAmount));

  let hstAmount = 0;
  if (invoice.applyHst && rawSubtotal > 0) {
    const taxableRaw = invoice.lineItems
      .filter((i) => i.taxableHST)
      .reduce((acc, i) => acc + Math.max(0, i.qty) * Math.max(0, i.unitPriceCAD), 0);
    const discountRatio = netPreTaxSubtotal / rawSubtotal;
    hstAmount = round2(taxableRaw * discountRatio * ONTARIO_HST_RATE);
  }

  const grandTotal = round2(netPreTaxSubtotal + hstAmount);
  const paidTotal = round2(
    invoice.payments.reduce((acc, p) => acc + Math.max(0, p.amountCAD), 0)
  );
  const remainingBalance = round2(Math.max(0, grandTotal - paidTotal));
  const paidRatio = grandTotal > 0 ? Math.min(1, paidTotal / grandTotal) : 0;

  let status: InvoiceFinancials['status'] = 'unpaid';
  if (grandTotal > 0 && remainingBalance <= 0.01) {
    status = 'paid';
  } else if (invoice.dueDate && invoice.dueDate < todayISO() && remainingBalance > 0.01) {
    status = 'overdue';
  } else if (paidTotal > 0) {
    status = 'deposit';
  }

  return {
    rawSubtotal,
    discountAmount,
    netPreTaxSubtotal,
    hstAmount,
    grandTotal,
    paidTotal,
    remainingBalance,
    paidRatio,
    status,
  };
}

export function formatPaymentMethodsSummary(profile: BusinessProfile): string {
  const labels: string[] = [];
  if (profile.paymentMethods.eTransfer.enabled) labels.push('e-Transfer');
  if (profile.paymentMethods.paypal.enabled) labels.push('PayPal');
  if (profile.paymentMethods.cash.enabled) labels.push('Cash');
  if (profile.paymentMethods.cheque.enabled) labels.push('Cheque');
  if (profile.paymentMethods.other.enabled) {
    labels.push(profile.paymentMethods.other.label.trim() || 'Other');
  }
  return labels.length > 0 ? labels.join(', ') : 'No payment method set';
}

export function getPaymentMethodDisplayName(
  method: PaymentMethodKey,
  profile: BusinessProfile
): string {
  switch (method) {
    case 'eTransfer':
      return 'Interac e-Transfer';
    case 'paypal':
      return 'PayPal';
    case 'cash':
      return 'Cash';
    case 'cheque':
      return 'Cheque';
    case 'other':
      return profile.paymentMethods.other.label.trim() || 'Other';
  }
}

export function buildAcceptedPaymentInstructions(
  enabledMethods: Record<PaymentMethodKey, boolean>,
  profile: BusinessProfile
): string[] {
  const lines: string[] = [];
  if (enabledMethods.eTransfer) {
    const email = profile.paymentMethods.eTransfer.email.trim();
    lines.push(email ? `Interac e-Transfer: ${email}` : 'Interac e-Transfer accepted');
  }
  if (enabledMethods.paypal) {
    const handle = profile.paymentMethods.paypal.handle.trim();
    lines.push(handle ? `PayPal: ${handle}` : 'PayPal accepted');
  }
  if (enabledMethods.cash) {
    const note = profile.paymentMethods.cash.note.trim();
    lines.push(note ? `Cash: ${note}` : 'Cash accepted on completion');
  }
  if (enabledMethods.cheque) {
    const payableTo = profile.paymentMethods.cheque.payableTo.trim();
    lines.push(payableTo ? `Cheque payable to: ${payableTo}` : 'Cheque accepted');
  }
  if (enabledMethods.other) {
    const label = profile.paymentMethods.other.label.trim() || 'Other';
    const instr = profile.paymentMethods.other.instructions.trim();
    lines.push(instr ? `${label}: ${instr}` : `${label} accepted`);
  }
  return lines;
}

export interface TaxRadarSummary {
  paidRevenuePreTax: number;
  hstCollected: number;
  deductibleExpenses: number;
  totalITCs: number;
  netHstOwing: number;
  estNetProfit: number;
  taxJarSetAside: number;
  safeToSpend: number;
  totalBusinessKm: number;
  rolling4QRevenue: number;
  thresholdPct: number;
  thresholdAlert: 'safe' | 'amber' | 'red';
  expensesByCategory: Record<T2125Category, number>;
}

export function calculateTaxRadar(params: {
  invoices: SavedInvoice[];
  expenses: ExpenseRecord[];
  loggedTrips: LoggedTrip[];
  hstRegistered: boolean;
  taxSetAsidePct: number;
  prior4QBaseline: number;
}): TaxRadarSummary {
  let paidRevenuePreTax = 0;
  let hstCollected = 0;

  for (const inv of params.invoices) {
    const fin = calculateInvoiceFinancials(inv);
    if (fin.paidRatio > 0) {
      paidRevenuePreTax += fin.netPreTaxSubtotal * fin.paidRatio;
      if (inv.applyHst) {
        hstCollected += fin.hstAmount * fin.paidRatio;
      }
    }
  }

  paidRevenuePreTax = round2(paidRevenuePreTax);
  hstCollected = round2(hstCollected);

  const expensesByCategory: Record<T2125Category, number> = {
    Supplies: 0,
    'Motor vehicle expenses': 0,
    'Small tools & safety gear': 0,
    'Advertising & admin': 0,
  };

  let deductibleExpenses = 0;
  let totalITCs = 0;

  for (const exp of params.expenses) {
    const preTax = Math.max(0, exp.preTaxCAD);
    const hst = Math.max(0, exp.hstPaidCAD);
    // Small Supplier deducts HST-included cost; HST-Registered claims HST as ITC and deducts pre-tax cost
    const deductible = params.hstRegistered ? preTax : preTax + hst;
    deductibleExpenses += deductible;
    totalITCs += hst;
    expensesByCategory[exp.category] = round2((expensesByCategory[exp.category] || 0) + deductible);
  }

  deductibleExpenses = round2(deductibleExpenses);
  totalITCs = round2(totalITCs);
  const netHstOwing = round2(hstCollected - totalITCs);

  const estNetProfit = round2(paidRevenuePreTax - deductibleExpenses);
  const safePct = Math.min(70, Math.max(0, params.taxSetAsidePct)) / 100;
  const taxJarSetAside = round2(estNetProfit > 0 ? estNetProfit * safePct : 0);
  const safeToSpend = round2(estNetProfit - taxJarSetAside);

  const totalBusinessKm = round2(params.loggedTrips.reduce((acc, t) => acc + Math.max(0, t.km), 0));

  const rolling4QRevenue = round2(Math.max(0, params.prior4QBaseline) + paidRevenuePreTax);
  const thresholdPct = Math.min(100, round2((rolling4QRevenue / 30000) * 100));
  const thresholdAlert: TaxRadarSummary['thresholdAlert'] =
    rolling4QRevenue >= 27500 ? 'red' : rolling4QRevenue >= 22500 ? 'amber' : 'safe';

  return {
    paidRevenuePreTax,
    hstCollected,
    deductibleExpenses,
    totalITCs,
    netHstOwing,
    estNetProfit,
    taxJarSetAside,
    safeToSpend,
    totalBusinessKm,
    rolling4QRevenue,
    thresholdPct,
    thresholdAlert,
    expensesByCategory,
  };
}

function csvCell(val: string | number): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function generateT2125Csv(params: {
  businessName: string;
  hstRegistered: boolean;
  hstNumber: string;
  taxSummary: TaxRadarSummary;
  invoices: SavedInvoice[];
  expenses: ExpenseRecord[];
  trips: LoggedTrip[];
}): string {
  const rows: string[] = [];
  rows.push(['FairQuote ON - CRA Form T2125 & Ontario HST Export', todayISO()].map(csvCell).join(','));
  rows.push(['Business Name', params.businessName || 'Solo Business'].map(csvCell).join(','));
  rows.push(
    [
      'HST Status',
      params.hstRegistered ? `HST Registered (${params.hstNumber || 'No HST # entered'})` : 'Small Supplier (<$30,000)',
    ]
      .map(csvCell)
      .join(',')
  );
  rows.push('');

  rows.push('SUMMARY METRICS');
  rows.push(['Paid Pre-Tax Revenue (CAD)', params.taxSummary.paidRevenuePreTax.toFixed(2)].map(csvCell).join(','));
  rows.push(['Deductible T2125 Expenses (CAD)', params.taxSummary.deductibleExpenses.toFixed(2)].map(csvCell).join(','));
  rows.push(['Estimated Net Profit (CAD)', params.taxSummary.estNetProfit.toFixed(2)].map(csvCell).join(','));
  rows.push(['Tax & CPP Set-Aside Jar (CAD)', params.taxSummary.taxJarSetAside.toFixed(2)].map(csvCell).join(','));
  if (params.hstRegistered) {
    rows.push(['HST Collected on Paid Invoices (CAD)', params.taxSummary.hstCollected.toFixed(2)].map(csvCell).join(','));
    rows.push(['Input Tax Credits / HST Paid (CAD)', params.taxSummary.totalITCs.toFixed(2)].map(csvCell).join(','));
    rows.push(['Net HST Owing (CAD)', params.taxSummary.netHstOwing.toFixed(2)].map(csvCell).join(','));
  }
  rows.push(['Total Logged Business Distance (km)', params.taxSummary.totalBusinessKm.toFixed(1)].map(csvCell).join(','));
  rows.push('');

  rows.push('EXPENSES BY CRA FORM T2125 CATEGORY');
  rows.push(['Category', 'Deductible Total (CAD)'].map(csvCell).join(','));
  (Object.keys(params.taxSummary.expensesByCategory) as T2125Category[]).forEach((cat) => {
    rows.push([cat, params.taxSummary.expensesByCategory[cat].toFixed(2)].map(csvCell).join(','));
  });
  rows.push('');

  rows.push('ITEMIZED RECEIPTS');
  rows.push(
    ['Date', 'Vendor', 'Description', 'T2125 Category', 'Pre-Tax (CAD)', 'HST Paid (CAD)', 'Deductible Amount (CAD)', 'Linked Ref']
      .map(csvCell)
      .join(',')
  );
  params.expenses.forEach((e) => {
    const ded = params.hstRegistered ? e.preTaxCAD : e.preTaxCAD + e.hstPaidCAD;
    rows.push(
      [
        e.date,
        e.vendor,
        e.description,
        e.category,
        e.preTaxCAD.toFixed(2),
        e.hstPaidCAD.toFixed(2),
        ded.toFixed(2),
        e.linkedRef,
      ]
        .map(csvCell)
        .join(',')
    );
  });
  rows.push('');

  rows.push('LOGGED BUSINESS MILEAGE ROUTES');
  rows.push(['Date', 'Route', 'Round-Trip km', 'Linked Ref'].map(csvCell).join(','));
  params.trips.forEach((t) => {
    rows.push([t.date, t.routeLabel, t.km.toFixed(1), t.linkedRef].map(csvCell).join(','));
  });
  rows.push('');

  rows.push('PAID / PARTIALLY PAID INVOICES (PROPORTIONAL REVENUE)');
  rows.push(
    ['Ref Code', 'Client', 'Job Title', 'Issue Date', 'Grand Total', 'Paid Received', 'Proportional Pre-Tax Revenue', 'Proportional HST Collected']
      .map(csvCell)
      .join(',')
  );
  params.invoices.forEach((inv) => {
    const fin = calculateInvoiceFinancials(inv);
    if (fin.paidTotal > 0) {
      rows.push(
        [
          inv.refCode,
          inv.clientName || 'Client',
          inv.jobTitle,
          inv.issueDate,
          fin.grandTotal.toFixed(2),
          fin.paidTotal.toFixed(2),
          (fin.netPreTaxSubtotal * fin.paidRatio).toFixed(2),
          (inv.applyHst ? fin.hstAmount * fin.paidRatio : 0).toFixed(2),
        ]
          .map(csvCell)
          .join(',')
      );
    }
  });

  return rows.join('\n');
}
