import { useEffect, useState } from 'react';
import regionsData from '../data/regions.json';
import tradesData from '../data/trades.json';
import { AppState, RegionPreset, SupplyChecklistItem, TradePreset } from '../types';
import { todayISO } from '../utils/calculations';

const STORAGE_KEY = 'fairquote_on_state_v1';

export const REGIONS: RegionPreset[] = regionsData.regions;
export const TRADES: TradePreset[] = tradesData.trades;

function buildDefaultSuppliesByTrade(): Record<string, SupplyChecklistItem[]> {
  const map: Record<string, SupplyChecklistItem[]> = {};
  for (const t of TRADES) {
    map[t.id] = t.defaultSupplies.map((s) => ({
      id: s.id,
      name: s.name,
      cost: s.cost,
      status: 'have',
      isCustom: false,
    }));
  }
  return map;
}

export function createInitialState(): AppState {
  const defaultRegion = REGIONS.find((r) => r.id === regionsData.defaultRegionId) || REGIONS[0];
  const defaultTrade = TRADES.find((t) => t.id === tradesData.defaultTradeId) || TRADES[0];
  const firstTemplate = defaultTrade.starterTemplates[0];

  return {
    selectedRegionId: defaultRegion.id,
    selectedTradeId: defaultTrade.id,
    customHourlyTargets: {},
    manualBenchmarks: {},
    spotPrices: [],
    customTemplatesByTrade: {},
    customScopeChipsByTrade: {},
    customRoutesByRegion: {},
    quoteDraft: {
      jobTitle: firstTemplate ? firstTemplate.title : 'Local Service Job',
      clientName: '',
      estimatedHours: firstTemplate ? firstTemplate.defaultHours : 2,
      minCalloutEnabled: defaultTrade.defaultMinCalloutEnabled,
      roundTripKm: defaultRegion.defaultRoundTripKm,
      activeScopeChipIds: [],
      suppliesByTrade: buildDefaultSuppliesByTrade(),
      customLineItems: [],
      selectedTier: 'standard',
      tierOverrides: {
        basic: {},
        standard: {},
        thorough: {},
      },
    },
    savedInvoices: [],
    nextRefSeq: 1,
    businessProfile: {
      businessName: '',
      phone: '',
      town: 'Drumbo, ON',
      hstNumber: '',
      defaultPaymentNote: 'Thank you for supporting a local Ontario business.',
      paymentMethods: {
        eTransfer: { enabled: true, email: '' },
        paypal: { enabled: false, handle: '' },
        cash: { enabled: false, note: 'Exact cash accepted on completion' },
        cheque: { enabled: false, payableTo: '' },
        other: { enabled: false, label: 'Debit / Bank Draft', instructions: '' },
      },
    },
    expenses: [],
    loggedTrips: [],
    hstRegistered: false,
    taxSetAsidePct: 25,
    vehicleKmRate: 0.73,
    prior4QBaseline: 0,
    demoUnlocked: false,
  };
}

function loadState(): AppState {
  const fallback = createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const mergedSupplies = {
      ...fallback.quoteDraft.suppliesByTrade,
      ...(parsed.quoteDraft?.suppliesByTrade || {}),
    };
    return {
      ...fallback,
      ...parsed,
      quoteDraft: {
        ...fallback.quoteDraft,
        ...(parsed.quoteDraft || {}),
        suppliesByTrade: mergedSupplies,
        tierOverrides: {
          ...fallback.quoteDraft.tierOverrides,
          ...(parsed.quoteDraft?.tierOverrides || {}),
        },
      },
      businessProfile: {
        ...fallback.businessProfile,
        ...(parsed.businessProfile || {}),
        paymentMethods: {
          ...fallback.businessProfile.paymentMethods,
          ...(parsed.businessProfile?.paymentMethods || {}),
        },
      },
    };
  } catch {
    return fallback;
  }
}

export function useFairQuoteStore() {
  const [state, setState] = useState<AppState>(loadState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  const currentRegion = REGIONS.find((r) => r.id === state.selectedRegionId) || REGIONS[0];
  const currentTrade = TRADES.find((t) => t.id === state.selectedTradeId) || TRADES[0];

  return {
    state,
    setState,
    currentRegion,
    currentTrade,
    today: todayISO(),
  };
}
