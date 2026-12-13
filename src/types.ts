export type NavTab = 'quote' | 'invoices' | 'expenses' | 'tax';

export type PaymentMethodKey = 'eTransfer' | 'paypal' | 'cash' | 'cheque' | 'other';

export interface RoutePreset {
  id: string;
  label: string;
  km: number;
  isCustom?: boolean;
}

export interface RegionPreset {
  id: string;
  label: string;
  shortLabel: string;
  multiplier: number;
  defaultRoundTripKm: number;
  estimateLabel: string;
  starterRoutes: RoutePreset[];
}

export interface JobTemplate {
  id: string;
  title: string;
  defaultHours: number;
  defaultRoundTripKm?: number;
  minCalloutHours?: number;
  note?: string;
  isCustom?: boolean;
}

export interface SupplyChecklistItem {
  id: string;
  name: string;
  cost: number;
  status: 'have' | 'need';
  isCustom?: boolean;
}

export interface ScopeChip {
  id: string;
  label: string;
  addHours: number;
  addSupplies: number;
  isCustom?: boolean;
}

export interface BenchmarkBand {
  low: number;
  typical: number;
  high: number;
  unit: string;
  note?: string;
}

export interface SecondaryBenchmark {
  label: string;
  low: number;
  typical: number;
  high: number;
  unit: string;
}

export interface TradePreset {
  id: string;
  name: string;
  suggestedHourly: number;
  minCalloutHours: number;
  defaultMinCalloutEnabled: boolean;
  benchmark: BenchmarkBand;
  secondaryBenchmark?: SecondaryBenchmark;
  starterTemplates: JobTemplate[];
  defaultSupplies: Array<{ id: string; name: string; cost: number }>;
  scopeChips: ScopeChip[];
  t2125Prompts: string[];
}

export interface CustomLineItem {
  id: string;
  description: string;
  amountCAD: number;
  taxableHST: boolean;
}

export type TierKey = 'basic' | 'standard' | 'thorough';

export interface TierOverride {
  label?: string;
  summary?: string;
  multiplier?: number;
  lockedPriceCAD?: number | null;
}

export interface CompetitorSpotPrice {
  id: string;
  tradeId: string;
  regionId: string;
  competitorName: string;
  priceCAD: number;
  unit: string;
  note?: string;
  date: string;
}

export interface PaymentMethodsConfig {
  eTransfer: { enabled: boolean; email: string };
  paypal: { enabled: boolean; handle: string };
  cash: { enabled: boolean; note: string };
  cheque: { enabled: boolean; payableTo: string };
  other: { enabled: boolean; label: string; instructions: string };
}

export interface BusinessProfile {
  businessName: string;
  phone: string;
  town: string;
  hstNumber: string;
  defaultPaymentNote: string;
  paymentMethods: PaymentMethodsConfig;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  qty: number;
  unitPriceCAD: number;
  taxableHST: boolean;
}

export interface LoggedPayment {
  id: string;
  date: string;
  amountCAD: number;
  method: PaymentMethodKey;
  memo: string;
}

export type DuePreset = 'receipt' | 'net7' | 'net14' | 'custom';

export interface SavedInvoice {
  id: string;
  refCode: string; // e.g., FQ-2026-001
  tradeId: string;
  regionId: string;
  tierKey: TierKey;
  tierLabel: string;
  jobTitle: string;
  clientName: string;
  clientContact: string;
  jobAddress: string;
  issueDate: string; // YYYY-MM-DD
  duePreset: DuePreset;
  dueDate: string; // YYYY-MM-DD
  lineItems: InvoiceLineItem[];
  discountType: 'flat' | 'percent';
  discountValue: number;
  applyHst: boolean;
  clientNotes: string;
  privateNotes: string;
  enabledPaymentMethods: Record<PaymentMethodKey, boolean>;
  payments: LoggedPayment[];
  createdAt: string;
}

export type T2125Category =
  | 'Supplies'
  | 'Motor vehicle expenses'
  | 'Small tools & safety gear'
  | 'Advertising & admin';

export interface ExpenseRecord {
  id: string;
  date: string;
  vendor: string;
  description: string;
  preTaxCAD: number;
  hstPaidCAD: number;
  category: T2125Category;
  linkedRef: string;
}

export interface LoggedTrip {
  id: string;
  date: string;
  routeLabel: string;
  km: number;
  linkedRef: string;
}

export interface QuoteDraftState {
  jobTitle: string;
  clientName: string;
  estimatedHours: number;
  minCalloutEnabled: boolean;
  roundTripKm: number;
  activeScopeChipIds: string[];
  suppliesByTrade: Record<string, SupplyChecklistItem[]>;
  customLineItems: CustomLineItem[];
  selectedTier: TierKey;
  tierOverrides: Record<TierKey, TierOverride>;
}

export interface AppState {
  selectedRegionId: string;
  selectedTradeId: string;
  customHourlyTargets: Record<string, number>;
  manualBenchmarks: Record<string, { low: number; typical: number; high: number }>;
  spotPrices: CompetitorSpotPrice[];
  customTemplatesByTrade: Record<string, JobTemplate[]>;
  customScopeChipsByTrade: Record<string, ScopeChip[]>;
  customRoutesByRegion: Record<string, RoutePreset[]>;
  quoteDraft: QuoteDraftState;
  savedInvoices: SavedInvoice[];
  nextRefSeq: number;
  businessProfile: BusinessProfile;
  expenses: ExpenseRecord[];
  loggedTrips: LoggedTrip[];
  hstRegistered: boolean;
  taxSetAsidePct: number;
  vehicleKmRate: number;
  prior4QBaseline: number;
  demoUnlocked: boolean;
}
