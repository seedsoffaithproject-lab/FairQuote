import React from 'react';
import { REGIONS, TRADES } from '../hooks/useFairQuoteStore';
import { PWAInstallButton } from './PWAControls';

interface HeaderSelectorsProps {
  selectedRegionId: string;
  selectedTradeId: string;
  onSelectRegion: (regionId: string) => void;
  onSelectTrade: (tradeId: string) => void;
}

export const HeaderSelectors: React.FC<HeaderSelectorsProps> = ({
  selectedRegionId,
  selectedTradeId,
  onSelectRegion,
  onSelectTrade,
}) => {
  return (
    <header className="no-print border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/icon.svg"
              alt="FairQuote ON"
              className="h-8 w-8 shrink-0 rounded-lg"
            />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              FairQuote ON
            </span>
          </div>
          <PWAInstallButton />
        </div>

        {/* Two compact wrapping selectors for Ontario Region & Trade Preset */}
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="block rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 focus-within:border-emerald-700 focus-within:bg-white">
            <span className="block text-xs font-medium text-slate-500">
              Ontario Region · Editable starting estimate
            </span>
            <select
              value={selectedRegionId}
              onChange={(e) => onSelectRegion(e.target.value)}
              aria-label="Ontario Region"
              className="mt-0.5 min-h-[36px] w-full bg-transparent text-sm font-semibold text-slate-900 focus:outline-none whitespace-normal break-words"
            >
              {REGIONS.map((region) => (
                <option key={region.id} value={region.id}>
                  {region.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 focus-within:border-emerald-700 focus-within:bg-white">
            <span className="block text-xs font-medium text-slate-500">
              Trade Preset
            </span>
            <select
              value={selectedTradeId}
              onChange={(e) => onSelectTrade(e.target.value)}
              aria-label="Trade Preset"
              className="mt-0.5 min-h-[36px] w-full bg-transparent text-sm font-semibold text-slate-900 focus:outline-none whitespace-normal break-words"
            >
              {TRADES.map((trade) => (
                <option key={trade.id} value={trade.id}>
                  {trade.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </header>
  );
};
