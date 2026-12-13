import React from 'react';
import { Calculator, FileText, Receipt, ShieldCheck } from 'lucide-react';
import { NavTab } from '../types';

interface BottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  unpaidCount: number;
}

const TABS: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'quote', label: 'Quote', icon: Calculator },
  { id: 'invoices', label: 'Invoices', icon: FileText },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'tax', label: 'Tax Radar', icon: ShieldCheck },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  unpaidCount,
}) => {
  return (
    <nav
      aria-label="Primary navigation"
      className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-4 items-center h-16">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 px-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700 ${
                isActive ? 'text-emerald-800' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <div className="relative">
                <Icon className={`h-[22px] w-[22px] ${isActive ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
                {tab.id === 'invoices' && unpaidCount > 0 && (
                  <span className="absolute -right-2.5 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-slate-900 px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                    {unpaidCount}
                  </span>
                )}
              </div>
              <span className={`text-[11px] tracking-tight whitespace-nowrap ${isActive ? 'font-bold' : 'font-medium'}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
