import { useMemo, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { ExpensesTab } from './components/ExpensesTab';
import { HeaderSelectors } from './components/HeaderSelectors';
import { InvoicesTab } from './components/InvoicesTab';
import { OfflineIndicator } from './components/PWAControls';
import { QuoteTab } from './components/QuoteTab';
import { TaxRadarTab } from './components/TaxRadarTab';
import { REGIONS, TRADES, useFairQuoteStore } from './hooks/useFairQuoteStore';
import { NavTab } from './types';
import { calculateInvoiceFinancials } from './utils/calculations';

export default function App() {
  const { state, setState, currentRegion, currentTrade } = useFairQuoteStore();
  const [activeTab, setActiveTab] = useState<NavTab>('quote');

  const unpaidCount = useMemo(
    () =>
      state.savedInvoices.filter((inv) => {
        const fin = calculateInvoiceFinancials(inv);
        return fin.status !== 'paid';
      }).length,
    [state.savedInvoices]
  );

  const handleSelectRegion = (regionId: string) => {
    const nextRegion = REGIONS.find((r) => r.id === regionId) || REGIONS[0];
    setState((prev) => ({
      ...prev,
      selectedRegionId: nextRegion.id,
      quoteDraft: {
        ...prev.quoteDraft,
        roundTripKm: nextRegion.defaultRoundTripKm,
      },
    }));
  };

  const handleSelectTrade = (tradeId: string) => {
    const nextTrade = TRADES.find((t) => t.id === tradeId) || TRADES[0];
    const firstTpl = nextTrade.starterTemplates[0];
    setState((prev) => ({
      ...prev,
      selectedTradeId: nextTrade.id,
      quoteDraft: {
        ...prev.quoteDraft,
        jobTitle: firstTpl ? firstTpl.title : nextTrade.name,
        estimatedHours: firstTpl ? firstTpl.defaultHours : 2,
        minCalloutEnabled: nextTrade.defaultMinCalloutEnabled,
        activeScopeChipIds: [],
        tierOverrides: {
          basic: {},
          standard: {},
          thorough: {},
        },
      },
    }));
  };

  const handleUseKmInQuote = (km: number) => {
    setState((prev) => ({
      ...prev,
      quoteDraft: {
        ...prev.quoteDraft,
        roundTripKm: km,
      },
    }));
    setActiveTab('quote');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <HeaderSelectors
        selectedRegionId={state.selectedRegionId}
        selectedTradeId={state.selectedTradeId}
        onSelectRegion={handleSelectRegion}
        onSelectTrade={handleSelectTrade}
      />

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-4 sm:px-6">
        <OfflineIndicator />

        {activeTab === 'quote' && (
          <QuoteTab
            state={state}
            setState={setState}
            region={currentRegion}
            trade={currentTrade}
            onGoToTab={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'invoices' && (
          <InvoicesTab
            state={state}
            setState={setState}
            onGoToTax={() => setActiveTab('tax')}
          />
        )}

        {activeTab === 'expenses' && (
          <ExpensesTab
            state={state}
            setState={setState}
            region={currentRegion}
            onUseKmInQuote={handleUseKmInQuote}
          />
        )}

        {activeTab === 'tax' && (
          <TaxRadarTab state={state} setState={setState} />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        unpaidCount={unpaidCount}
      />
    </div>
  );
}
