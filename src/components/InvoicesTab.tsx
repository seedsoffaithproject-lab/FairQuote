import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  Edit3,
  MessageSquare,
  Plus,
  Printer,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppState,
  DuePreset,
  InvoiceLineItem,
  LoggedPayment,
  PaymentMethodKey,
  SavedInvoice,
} from '../types';
import {
  addDaysISO,
  buildAcceptedPaymentInstructions,
  calculateInvoiceFinancials,
  formatCAD,
  formatPaymentMethodsSummary,
  formatRefCode,
  getPaymentMethodDisplayName,
  todayISO,
} from '../utils/calculations';

interface InvoicesTabProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onGoToTax: () => void;
}

type InvoiceFilter = 'all' | 'unpaid' | 'deposit' | 'overdue' | 'paid';

const PAYMENT_MEMO_PLACEHOLDERS: Record<PaymentMethodKey, string> = {
  eTransfer: 'Sender name or Interac ref #',
  paypal: 'PayPal transaction ID',
  cash: 'Cash receipt note (e.g. paid on driveway)',
  cheque: 'Cheque #',
  other: 'Method detail / receipt reference',
};

export const InvoicesTab: React.FC<InvoicesTabProps> = ({
  state,
  setState,
  onGoToTax,
}) => {
  const [businessExpanded, setBusinessExpanded] = useState(false);
  const [filter, setFilter] = useState<InvoiceFilter>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [paymentPanelId, setPaymentPanelId] = useState<string | null>(null);
  const [followUpId, setFollowUpId] = useState<string | null>(null);
  const [printInvoiceId, setPrintInvoiceId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // New payment form state
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payMethod, setPayMethod] = useState<PaymentMethodKey>('eTransfer');
  const [payMemo, setPayMemo] = useState('');

  // New line item form state inside editing invoice
  const [newItemDesc, setNewItemDesc] = useState('');
  const [newItemQty, setNewItemQty] = useState('1');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemTaxable, setNewItemTaxable] = useState(true);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((p) => (p === msg ? null : p)), 3200);
  };

  const bp = state.businessProfile;
  const businessSummarySubtitle = `${bp.businessName.trim() || 'Add your name'} · ${formatPaymentMethodsSummary(
    bp
  )}${bp.town.trim() ? ` · ${bp.town.trim()}` : ''}`;

  const enrichedInvoices = useMemo(
    () =>
      state.savedInvoices.map((inv) => ({
        invoice: inv,
        fin: calculateInvoiceFinancials(inv),
      })),
    [state.savedInvoices]
  );

  const totals = useMemo(() => {
    let remaining = 0;
    let paid = 0;
    for (const item of enrichedInvoices) {
      remaining += item.fin.remainingBalance;
      paid += item.fin.paidTotal;
    }
    return { remaining, paid };
  }, [enrichedInvoices]);

  const filteredInvoices = useMemo(() => {
    if (filter === 'all') return enrichedInvoices;
    return enrichedInvoices.filter((item) => item.fin.status === filter);
  }, [enrichedInvoices, filter]);

  const activeUnpaidCount = enrichedInvoices.filter((i) => i.fin.status !== 'paid').length;

  const updateBusinessProfile = (patch: Partial<AppState['businessProfile']>) => {
    setState((prev) => ({
      ...prev,
      businessProfile: { ...prev.businessProfile, ...patch },
    }));
  };

  const updatePaymentMethod = <K extends PaymentMethodKey>(
    key: K,
    patch: Partial<AppState['businessProfile']['paymentMethods'][K]>
  ) => {
    setState((prev) => ({
      ...prev,
      businessProfile: {
        ...prev.businessProfile,
        paymentMethods: {
          ...prev.businessProfile.paymentMethods,
          [key]: {
            ...prev.businessProfile.paymentMethods[key],
            ...patch,
          },
        },
      },
    }));
  };

  const updateInvoice = (id: string, updater: (inv: SavedInvoice) => SavedInvoice) => {
    setState((prev) => ({
      ...prev,
      savedInvoices: prev.savedInvoices.map((inv) => (inv.id === id ? updater(inv) : inv)),
    }));
  };

  const handleDuePresetChange = (inv: SavedInvoice, preset: DuePreset) => {
    let due = inv.dueDate;
    if (preset === 'receipt') due = inv.issueDate;
    if (preset === 'net7') due = addDaysISO(inv.issueDate, 7);
    if (preset === 'net14') due = addDaysISO(inv.issueDate, 14);
    updateInvoice(inv.id, (curr) => ({ ...curr, duePreset: preset, dueDate: due }));
  };

  const handleAddInvoiceLineItem = (e: React.FormEvent, invoiceId: string) => {
    e.preventDefault();
    const desc = newItemDesc.trim();
    const qty = parseFloat(newItemQty) || 1;
    const price = parseFloat(newItemPrice);
    if (!desc || !Number.isFinite(price) || price < 0) return;

    const item: InvoiceLineItem = {
      id: `ili_${Date.now()}`,
      description: desc,
      qty: Math.max(0.25, qty),
      unitPriceCAD: Math.round(price * 100) / 100,
      taxableHST: newItemTaxable,
    };

    updateInvoice(invoiceId, (curr) => ({
      ...curr,
      lineItems: [...curr.lineItems, item],
    }));

    setNewItemDesc('');
    setNewItemQty('1');
    setNewItemPrice('');
    setNewItemTaxable(true);
  };

  const openPaymentPanel = (inv: SavedInvoice) => {
    if (paymentPanelId === inv.id) {
      setPaymentPanelId(null);
      return;
    }
    const fin = calculateInvoiceFinancials(inv);
    setPayAmount(fin.remainingBalance > 0 ? fin.remainingBalance.toFixed(2) : '');
    setPayDate(todayISO());
    const firstEnabled = (['eTransfer', 'paypal', 'cash', 'cheque', 'other'] as PaymentMethodKey[]).find(
      (k) => inv.enabledPaymentMethods[k]
    );
    setPayMethod(firstEnabled || 'eTransfer');
    setPayMemo('');
    setPaymentPanelId(inv.id);
  };

  const handleRecordPayment = (e: React.FormEvent, inv: SavedInvoice) => {
    e.preventDefault();
    const amount = parseFloat(payAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const payment: LoggedPayment = {
      id: `pay_${Date.now()}`,
      date: payDate || todayISO(),
      amountCAD: Math.round(amount * 100) / 100,
      method: payMethod,
      memo: payMemo.trim(),
    };
    updateInvoice(inv.id, (curr) => ({
      ...curr,
      payments: [...curr.payments, payment],
    }));
    setPaymentPanelId(null);
    notify(`Recorded ${formatCAD(payment.amountCAD)} via ${getPaymentMethodDisplayName(payMethod, bp)}`);
  };

  const handleCopySummary = async (inv: SavedInvoice) => {
    const fin = calculateInvoiceFinancials(inv);
    const payLines = buildAcceptedPaymentInstructions(inv.enabledPaymentMethods, bp);
    const sender = bp.businessName.trim() || 'FairQuote ON Trade Services';
    const text = `Invoice ${inv.refCode} — ${sender}
Client: ${inv.clientName}
Job: ${inv.jobTitle}
Issued: ${inv.issueDate} · Due: ${inv.dueDate}
Total: ${formatCAD(fin.grandTotal)}${inv.applyHst ? ` (incl. ${formatCAD(fin.hstAmount)} HST)` : ''}
Paid: ${formatCAD(fin.paidTotal)}
Remaining Balance: ${formatCAD(fin.remainingBalance)}
${inv.clientNotes ? `\nNote: ${inv.clientNotes}` : ''}
${payLines.length > 0 ? `\nAccepted Payment Methods:\n${payLines.map((l) => `- ${l}`).join('\n')}` : ''}`;

    try {
      await navigator.clipboard.writeText(text);
      notify(`Copied summary for ${inv.refCode}`);
    } catch {
      notify('Could not copy automatically');
    }
  };

  const handleCopyThankYouReceipt = async (inv: SavedInvoice) => {
    const fin = calculateInvoiceFinancials(inv);
    const sender = bp.businessName.trim() || 'FairQuote ON Trade Services';
    const paymentBreakdown = inv.payments.map(
      (p) =>
        `• ${formatCAD(p.amountCAD)} via ${getPaymentMethodDisplayName(p.method, bp)} (${p.date}${
          p.memo ? ` — ${p.memo}` : ''
        })`
    );
    const text = `Thank you, ${inv.clientName}!

Payment received in full for ${inv.jobTitle} (Invoice ${inv.refCode}).
Total Paid: ${formatCAD(fin.paidTotal)}
Balance Remaining: $0.00
${paymentBreakdown.length > 0 ? `\nPayment Details:\n${paymentBreakdown.join('\n')}\n` : ''}
We appreciate your business!
— ${sender}${bp.phone ? ` (${bp.phone})` : ''}`;

    try {
      await navigator.clipboard.writeText(text);
      notify(`Copied Thank-You Receipt for ${inv.refCode}`);
    } catch {
      notify('Could not copy automatically');
    }
  };

  const handleCopyFollowUp = async (inv: SavedInvoice, days: 3 | 7) => {
    const fin = calculateInvoiceFinancials(inv);
    const sender = bp.businessName.trim() || 'FairQuote ON Trade Services';
    const payLines = buildAcceptedPaymentInstructions(inv.enabledPaymentMethods, bp);
    const methodsBlock =
      payLines.length > 0
        ? `\n\nConvenient ways to pay:\n${payLines.map((l) => `• ${l}`).join('\n')}`
        : '';

    const text =
      days === 3
        ? `Hi ${inv.clientName}, hope everything is looking great after "${inv.jobTitle}"! Just a quick friendly reminder that invoice ${inv.refCode} has a remaining balance of ${formatCAD(
            fin.remainingBalance
          )} (due ${inv.dueDate}).${methodsBlock}\n\nThank you!\n— ${sender}`
        : `Hi ${inv.clientName}, checking in regarding invoice ${inv.refCode} for "${inv.jobTitle}". There is an open balance of ${formatCAD(
            fin.remainingBalance
          )} which was due ${inv.dueDate}. Please let me know if you have any questions or need the invoice resent.${methodsBlock}\n\nBest regards,\n${sender}`;

    try {
      await navigator.clipboard.writeText(text);
      notify(`Copied ${days}-day follow-up for ${inv.refCode}`);
    } catch {
      notify('Could not copy automatically');
    }
  };

  const handleRepeatJob = (inv: SavedInvoice) => {
    if (!state.demoUnlocked && activeUnpaidCount >= 3) {
      notify('3 active unpaid limit reached — unlock on Tax Radar to repeat');
      onGoToTax();
      return;
    }
    const nextCode = formatRefCode(state.nextRefSeq);
    const issue = todayISO();
    const due =
      inv.duePreset === 'receipt'
        ? issue
        : inv.duePreset === 'net14'
        ? addDaysISO(issue, 14)
        : addDaysISO(issue, 7);

    const cloned: SavedInvoice = {
      ...inv,
      id: `inv_${Date.now()}`,
      refCode: nextCode,
      issueDate: issue,
      dueDate: due,
      lineItems: inv.lineItems.map((li) => ({ ...li, id: `ili_${Date.now()}_${Math.random()}` })),
      payments: [],
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      savedInvoices: [cloned, ...prev.savedInvoices],
      nextRefSeq: prev.nextRefSeq + 1,
    }));
    notify(`Created repeat job ${nextCode}`);
  };

  const printingItem = enrichedInvoices.find((i) => i.invoice.id === printInvoiceId);

  const renderStatusLabel = (status: 'paid' | 'overdue' | 'deposit' | 'unpaid') => {
    switch (status) {
      case 'paid':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
            Paid
          </span>
        );
      case 'overdue':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
            <AlertCircle className="h-3.5 w-3.5 text-red-600" />
            Overdue
          </span>
        );
      case 'deposit':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800">
            <CreditCard className="h-3.5 w-3.5 text-amber-700" />
            Deposit Paid
          </span>
        );
      default:
        return <span className="text-xs font-semibold text-slate-600">Unpaid</span>;
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          role="status"
          className="no-print flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900"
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

      {/* COLLAPSIBLE MY BUSINESS INFO CARD */}
      <section className="no-print rounded-2xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setBusinessExpanded((v) => !v)}
          className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left sm:px-5"
        >
          <div className="min-w-0">
            <div className="font-display text-base font-bold text-slate-900">
              My Business Info
            </div>
            <div className="mt-0.5 truncate text-xs text-slate-500">
              {businessSummarySubtitle}
            </div>
          </div>
          {businessExpanded ? (
            <ChevronUp className="h-5 w-5 shrink-0 text-slate-500" />
          ) : (
            <ChevronDown className="h-5 w-5 shrink-0 text-slate-500" />
          )}
        </button>

        {businessExpanded && (
          <div className="space-y-4 border-t border-slate-200 p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Business / Personal Name</span>
                <input
                  type="text"
                  value={bp.businessName}
                  onChange={(e) => updateBusinessProfile({ businessName: e.target.value })}
                  placeholder="e.g. Drumbo Home Care"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-600">Phone Number</span>
                <input
                  type="tel"
                  value={bp.phone}
                  onChange={(e) => updateBusinessProfile({ phone: e.target.value })}
                  placeholder="(519) 555-0142"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-600">Town / Service Region</span>
                <input
                  type="text"
                  value={bp.town}
                  onChange={(e) => updateBusinessProfile({ town: e.target.value })}
                  placeholder="Drumbo, ON"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </label>

              {state.hstRegistered && (
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">
                    Ontario HST Registration #
                  </span>
                  <input
                    type="text"
                    value={bp.hstNumber}
                    onChange={(e) => updateBusinessProfile({ hstNumber: e.target.value })}
                    placeholder="12345 6789 RT0001"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
                  />
                </label>
              )}

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-slate-600">Default Payment Note</span>
                <input
                  type="text"
                  value={bp.defaultPaymentNote}
                  onChange={(e) => updateBusinessProfile({ defaultPaymentNote: e.target.value })}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </label>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-3">
              <div className="text-xs font-bold text-slate-800">Accepted Payment Methods</div>

              {/* 1. Interac e-Transfer */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm font-semibold text-slate-900">
                  <input
                    type="checkbox"
                    checked={bp.paymentMethods.eTransfer.enabled}
                    onChange={(e) =>
                      updatePaymentMethod('eTransfer', { enabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-emerald-700"
                  />
                  <span>Interac e-Transfer</span>
                </label>
                {bp.paymentMethods.eTransfer.enabled && (
                  <input
                    type="email"
                    value={bp.paymentMethods.eTransfer.email}
                    onChange={(e) => updatePaymentMethod('eTransfer', { email: e.target.value })}
                    placeholder="e-Transfer email (e.g. pay@mybusiness.ca)"
                    className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                )}
              </div>

              {/* 2. PayPal */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm font-semibold text-slate-900">
                  <input
                    type="checkbox"
                    checked={bp.paymentMethods.paypal.enabled}
                    onChange={(e) => updatePaymentMethod('paypal', { enabled: e.target.checked })}
                    className="h-4 w-4 accent-emerald-700"
                  />
                  <span>PayPal</span>
                </label>
                {bp.paymentMethods.paypal.enabled && (
                  <input
                    type="text"
                    value={bp.paymentMethods.paypal.handle}
                    onChange={(e) => updatePaymentMethod('paypal', { handle: e.target.value })}
                    placeholder="PayPal email or paypal.me/yourhandle"
                    className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                )}
              </div>

              {/* 3. Cash */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm font-semibold text-slate-900">
                  <input
                    type="checkbox"
                    checked={bp.paymentMethods.cash.enabled}
                    onChange={(e) => updatePaymentMethod('cash', { enabled: e.target.checked })}
                    className="h-4 w-4 accent-emerald-700"
                  />
                  <span>Cash</span>
                </label>
                {bp.paymentMethods.cash.enabled && (
                  <input
                    type="text"
                    value={bp.paymentMethods.cash.note}
                    onChange={(e) => updatePaymentMethod('cash', { note: e.target.value })}
                    placeholder="Optional note (e.g. Exact cash accepted on completion)"
                    className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                )}
              </div>

              {/* 4. Cheque */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm font-semibold text-slate-900">
                  <input
                    type="checkbox"
                    checked={bp.paymentMethods.cheque.enabled}
                    onChange={(e) => updatePaymentMethod('cheque', { enabled: e.target.checked })}
                    className="h-4 w-4 accent-emerald-700"
                  />
                  <span>Cheque</span>
                </label>
                {bp.paymentMethods.cheque.enabled && (
                  <input
                    type="text"
                    value={bp.paymentMethods.cheque.payableTo}
                    onChange={(e) => updatePaymentMethod('cheque', { payableTo: e.target.value })}
                    placeholder="Payable to (legal or business name)"
                    className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                )}
              </div>

              {/* 5. Other */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm font-semibold text-slate-900">
                  <input
                    type="checkbox"
                    checked={bp.paymentMethods.other.enabled}
                    onChange={(e) => updatePaymentMethod('other', { enabled: e.target.checked })}
                    className="h-4 w-4 accent-emerald-700"
                  />
                  <span>Other (Debit terminal, bank draft, etc.)</span>
                </label>
                {bp.paymentMethods.other.enabled && (
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={bp.paymentMethods.other.label}
                      onChange={(e) => updatePaymentMethod('other', { label: e.target.value })}
                      placeholder="Method label (e.g. Square Tap)"
                      className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                    <input
                      type="text"
                      value={bp.paymentMethods.other.instructions}
                      onChange={(e) =>
                        updatePaymentMethod('other', { instructions: e.target.value })
                      }
                      placeholder="Instructions for client"
                      className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* SUMMARY TOTALS + FILTER TABS */}
      <div className="no-print grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Remaining Balance</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCAD(totals.remaining)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Paid Received</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-800 tabular-nums">
            {formatCAD(totals.paid)}
          </div>
        </div>
      </div>

      <div className="no-print flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'unpaid', label: 'Unpaid' },
            { id: 'deposit', label: 'Deposit' },
            { id: 'overdue', label: 'Overdue' },
            { id: 'paid', label: 'Paid' },
          ] as Array<{ id: InvoiceFilter; label: string }>
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* INVOICES LIST */}
      {filteredInvoices.length === 0 ? (
        <div className="no-print rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">
            No invoices in &ldquo;{filter}&rdquo;
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Build a quote on the Quote tab and tap &ldquo;Save Quote to Invoices&rdquo; to track payments and receipts.
          </p>
        </div>
      ) : (
        <div className="no-print space-y-4">
          {filteredInvoices.map(({ invoice: inv, fin }) => {
            const isEditing = editingId === inv.id;
            const isPaying = paymentPanelId === inv.id;
            const isFollowUp = followUpId === inv.id;

            return (
              <article
                key={inv.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
              >
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-slate-900">{inv.refCode}</span>
                      <span aria-hidden="true">·</span>
                      {renderStatusLabel(fin.status)}
                      <span aria-hidden="true">·</span>
                      <span>Due {inv.dueDate}</span>
                    </div>
                    <h3 className="mt-1 font-display text-base font-bold text-slate-900">
                      {inv.jobTitle}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {inv.clientName}
                      {inv.clientContact ? ` · ${inv.clientContact}` : ''}
                      {inv.jobAddress ? ` · ${inv.jobAddress}` : ''}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                      {formatCAD(fin.remainingBalance)}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      Remaining of {formatCAD(fin.grandTotal)}
                      {inv.applyHst && ` (incl. ${formatCAD(fin.hstAmount)} HST)`}
                    </div>
                  </div>
                </div>

                {/* Per-Invoice Quick Payment Method Toggles */}
                {fin.status !== 'paid' && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] font-semibold text-slate-500 mr-1">
                      Accept on this job:
                    </span>
                    {(['eTransfer', 'paypal', 'cash', 'cheque', 'other'] as PaymentMethodKey[]).map(
                      (mKey) => {
                        const active = inv.enabledPaymentMethods[mKey];
                        const shortLabel =
                          mKey === 'eTransfer'
                            ? 'e-Transfer'
                            : mKey === 'paypal'
                            ? 'PayPal'
                            : mKey === 'cash'
                            ? 'Cash'
                            : mKey === 'cheque'
                            ? 'Cheque'
                            : bp.paymentMethods.other.label.trim() || 'Other';
                        return (
                          <button
                            key={mKey}
                            type="button"
                            onClick={() =>
                              updateInvoice(inv.id, (c) => ({
                                ...c,
                                enabledPaymentMethods: {
                                  ...c.enabledPaymentMethods,
                                  [mKey]: !active,
                                },
                              }))
                            }
                            aria-pressed={active}
                            className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                              active
                                ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                                : 'border-slate-200 bg-white text-slate-400 hover:text-slate-700'
                            }`}
                          >
                            {active ? `✓ ${shortLabel}` : shortLabel}
                          </button>
                        );
                      }
                    )}
                  </div>
                )}

                {/* Logged Payments History */}
                {inv.payments.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                    <div className="text-[11px] font-semibold text-slate-600">
                      Recorded Payments ({formatCAD(fin.paidTotal)} received)
                    </div>
                    {inv.payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-slate-700">
                          <span className="inline-flex items-center rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-900">
                            {getPaymentMethodDisplayName(p.method, bp)}
                          </span>
                          <span className="text-slate-500">
                            {p.date}
                            {p.memo ? ` · ${p.memo}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                            {formatCAD(p.amountCAD)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateInvoice(inv.id, (curr) => ({
                                ...curr,
                                payments: curr.payments.filter((x) => x.id !== p.id),
                              }))
                            }
                            aria-label="Delete payment"
                            className="p-1 text-slate-400 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Action Row */}
                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  {fin.status !== 'paid' && (
                    <button
                      type="button"
                      onClick={() => openPaymentPanel(inv)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <CreditCard className="h-4 w-4" />
                      <span>Record Payment</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setEditingId(isEditing ? null : inv.id)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Edit3 className="h-4 w-4" />
                    <span>{isEditing ? 'Close Edit' : 'Edit Invoice'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopySummary(inv)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Copy className="h-4 w-4" />
                    <span>Copy Summary</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrintInvoiceId(inv.id)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Printer className="h-4 w-4" />
                    <span>Print / Save PDF</span>
                  </button>

                  {fin.status === 'paid' ? (
                    <button
                      type="button"
                      onClick={() => handleCopyThankYouReceipt(inv)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Copy Thank-You Receipt</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setFollowUpId(isFollowUp ? null : inv.id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      <MessageSquare className="h-4 w-4" />
                      <span>Follow-Up</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRepeatJob(inv)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Repeat className="h-4 w-4" />
                    <span>Repeat</span>
                  </button>
                </div>

                {/* Follow-up Templates */}
                {isFollowUp && fin.status !== 'paid' && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                    <div className="text-xs font-semibold text-slate-800">
                      Unpaid Follow-Up Templates (includes {inv.refCode}, {formatCAD(fin.remainingBalance)} balance & enabled payment methods)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyFollowUp(inv, 3)}
                        className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100"
                      >
                        Copy Polite 3-Day Follow-Up
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyFollowUp(inv, 7)}
                        className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100"
                      >
                        Copy Firm 7-Day Follow-Up
                      </button>
                    </div>
                  </div>
                )}

                {/* Record Payment / Partial Deposit Panel */}
                {isPaying && (
                  <form
                    onSubmit={(e) => handleRecordPayment(e, inv)}
                    className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        Record Payment / Partial Deposit
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setPayAmount((fin.remainingBalance * 0.3).toFixed(2))
                          }
                          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800"
                        >
                          30% Deposit
                        </button>
                        <button
                          type="button"
                          onClick={() => setPayAmount(fin.remainingBalance.toFixed(2))}
                          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800"
                        >
                          Full Balance
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <label className="block">
                        <span className="text-xs text-slate-600">Amount ($ CAD)</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums"
                        />
                      </label>

                      <label className="block">
                        <span className="text-xs text-slate-600">Date</span>
                        <input
                          type="date"
                          required
                          value={payDate}
                          onChange={(e) => setPayDate(e.target.value)}
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                        />
                      </label>

                      <label className="block">
                        <span className="text-xs text-slate-600">Method</span>
                        <select
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value as PaymentMethodKey)}
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                        >
                          <option value="eTransfer">Interac e-Transfer</option>
                          <option value="paypal">PayPal</option>
                          <option value="cash">Cash</option>
                          <option value="cheque">Cheque</option>
                          <option value="other">
                            {bp.paymentMethods.other.label.trim() || 'Other'}
                          </option>
                        </select>
                      </label>

                      <label className="block sm:col-span-3">
                        <span className="text-xs text-slate-600">Reference / Memo</span>
                        <input
                          type="text"
                          value={payMemo}
                          onChange={(e) => setPayMemo(e.target.value)}
                          placeholder={PAYMENT_MEMO_PLACEHOLDERS[payMethod]}
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                        />
                      </label>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="min-h-[44px] rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white"
                      >
                        Save Payment
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentPanelId(null)}
                        className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {/* FULL PER-INVOICE EDITING PANEL */}
                {isEditing && (
                  <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-display text-sm font-bold text-slate-900">
                        Edit Invoice {inv.refCode}
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          setState((prev) => ({
                            ...prev,
                            savedInvoices: prev.savedInvoices.filter((x) => x.id !== inv.id),
                          }));
                          setEditingId(null);
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-red-700 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete Invoice</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="text-xs font-medium text-slate-600">Client Name</span>
                        <input
                          type="text"
                          value={inv.clientName}
                          onChange={(e) =>
                            updateInvoice(inv.id, (c) => ({ ...c, clientName: e.target.value }))
                          }
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-slate-600">Phone or Email</span>
                        <input
                          type="text"
                          value={inv.clientContact}
                          onChange={(e) =>
                            updateInvoice(inv.id, (c) => ({ ...c, clientContact: e.target.value }))
                          }
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-slate-600">Job Title</span>
                        <input
                          type="text"
                          value={inv.jobTitle}
                          onChange={(e) =>
                            updateInvoice(inv.id, (c) => ({ ...c, jobTitle: e.target.value }))
                          }
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-slate-600">Job Address / Town</span>
                        <input
                          type="text"
                          value={inv.jobAddress}
                          onChange={(e) =>
                            updateInvoice(inv.id, (c) => ({ ...c, jobAddress: e.target.value }))
                          }
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                        />
                      </label>

                      <label className="block">
                        <span className="text-xs font-medium text-slate-600">Issue Date</span>
                        <input
                          type="date"
                          value={inv.issueDate}
                          onChange={(e) =>
                            updateInvoice(inv.id, (c) => ({ ...c, issueDate: e.target.value }))
                          }
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                        />
                      </label>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="block">
                          <span className="text-xs font-medium text-slate-600">Due Terms</span>
                          <select
                            value={inv.duePreset}
                            onChange={(e) =>
                              handleDuePresetChange(inv, e.target.value as DuePreset)
                            }
                            className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold"
                          >
                            <option value="receipt">Due on receipt</option>
                            <option value="net7">Net 7</option>
                            <option value="net14">Net 14</option>
                            <option value="custom">Custom date</option>
                          </select>
                        </label>
                        <label className="block">
                          <span className="text-xs font-medium text-slate-600">Due Date</span>
                          <input
                            type="date"
                            value={inv.dueDate}
                            onChange={(e) =>
                              updateInvoice(inv.id, (c) => ({
                                ...c,
                                duePreset: 'custom',
                                dueDate: e.target.value,
                              }))
                            }
                            className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Line Items Editor */}
                    <div className="space-y-2 border-t border-slate-200 pt-3">
                      <div className="text-xs font-bold text-slate-800">Line Items</div>
                      {inv.lineItems.map((li) => (
                        <div
                          key={li.id}
                          className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-2.5 sm:grid-cols-12 sm:items-center"
                        >
                          <input
                            type="text"
                            value={li.description}
                            onChange={(e) =>
                              updateInvoice(inv.id, (c) => ({
                                ...c,
                                lineItems: c.lineItems.map((x) =>
                                  x.id === li.id ? { ...x, description: e.target.value } : x
                                ),
                              }))
                            }
                            className="min-h-[40px] rounded border border-slate-200 px-2 text-xs sm:col-span-5"
                          />
                          <input
                            type="number"
                            step="0.25"
                            min="0.25"
                            value={li.qty}
                            onChange={(e) =>
                              updateInvoice(inv.id, (c) => ({
                                ...c,
                                lineItems: c.lineItems.map((x) =>
                                  x.id === li.id
                                    ? { ...x, qty: Math.max(0.25, parseFloat(e.target.value) || 1) }
                                    : x
                                ),
                              }))
                            }
                            className="min-h-[40px] rounded border border-slate-200 px-2 font-mono text-xs tabular-nums sm:col-span-2"
                          />
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={li.unitPriceCAD}
                            onChange={(e) =>
                              updateInvoice(inv.id, (c) => ({
                                ...c,
                                lineItems: c.lineItems.map((x) =>
                                  x.id === li.id
                                    ? {
                                        ...x,
                                        unitPriceCAD: Math.max(0, parseFloat(e.target.value) || 0),
                                      }
                                    : x
                                ),
                              }))
                            }
                            className="min-h-[40px] rounded border border-slate-200 px-2 font-mono text-xs tabular-nums sm:col-span-2"
                          />
                          <label className="flex items-center gap-1 text-[11px] text-slate-600 sm:col-span-2">
                            <input
                              type="checkbox"
                              checked={li.taxableHST}
                              onChange={(e) =>
                                updateInvoice(inv.id, (c) => ({
                                  ...c,
                                  lineItems: c.lineItems.map((x) =>
                                    x.id === li.id ? { ...x, taxableHST: e.target.checked } : x
                                  ),
                                }))
                              }
                              className="h-4 w-4 accent-emerald-700"
                            />
                            <span>HST</span>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              updateInvoice(inv.id, (c) => ({
                                ...c,
                                lineItems: c.lineItems.filter((x) => x.id !== li.id),
                              }))
                            }
                            aria-label="Remove line item"
                            className="min-h-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 sm:col-span-1"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}

                      <form
                        onSubmit={(e) => handleAddInvoiceLineItem(e, inv.id)}
                        className="grid grid-cols-1 gap-2 rounded-lg border border-dashed border-slate-300 bg-white p-2.5 sm:grid-cols-12 sm:items-center"
                      >
                        <input
                          type="text"
                          required
                          value={newItemDesc}
                          onChange={(e) => setNewItemDesc(e.target.value)}
                          placeholder="+ New line item description"
                          className="min-h-[40px] rounded border border-slate-300 px-2.5 text-xs sm:col-span-5"
                        />
                        <input
                          type="number"
                          step="0.25"
                          min="0.25"
                          value={newItemQty}
                          onChange={(e) => setNewItemQty(e.target.value)}
                          placeholder="Qty"
                          className="min-h-[40px] rounded border border-slate-300 px-2 font-mono text-xs tabular-nums sm:col-span-2"
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={newItemPrice}
                          onChange={(e) => setNewItemPrice(e.target.value)}
                          placeholder="$ Price"
                          className="min-h-[40px] rounded border border-slate-300 px-2 font-mono text-xs tabular-nums sm:col-span-2"
                        />
                        <label className="flex items-center gap-1 text-[11px] text-slate-600 sm:col-span-2">
                          <input
                            type="checkbox"
                            checked={newItemTaxable}
                            onChange={(e) => setNewItemTaxable(e.target.checked)}
                            className="h-4 w-4 accent-emerald-700"
                          />
                          <span>HST</span>
                        </label>
                        <button
                          type="submit"
                          aria-label="Add line item"
                          className="min-h-[40px] flex items-center justify-center rounded-lg bg-slate-900 px-2 text-xs font-semibold text-white sm:col-span-1"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </form>
                    </div>

                    {/* Discount & HST Toggle */}
                    <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 sm:grid-cols-3">
                      <label className="block">
                        <span className="text-xs font-medium text-slate-600">Discount Type</span>
                        <select
                          value={inv.discountType}
                          onChange={(e) =>
                            updateInvoice(inv.id, (c) => ({
                              ...c,
                              discountType: e.target.value as 'flat' | 'percent',
                            }))
                          }
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                        >
                          <option value="flat">Flat ($ CAD)</option>
                          <option value="percent">Percentage (%)</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-slate-600">Discount Amount</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={inv.discountValue}
                          onChange={(e) =>
                            updateInvoice(inv.id, (c) => ({
                              ...c,
                              discountValue: Math.max(0, parseFloat(e.target.value) || 0),
                            }))
                          }
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums"
                        />
                      </label>
                      <label className="flex min-h-[44px] cursor-pointer items-center gap-2 pt-5 text-xs font-semibold text-slate-800">
                        <input
                          type="checkbox"
                          checked={inv.applyHst}
                          onChange={(e) =>
                            updateInvoice(inv.id, (c) => ({ ...c, applyHst: e.target.checked }))
                          }
                          className="h-4 w-4 accent-emerald-700"
                        />
                        <span>Apply 13% Ontario HST</span>
                      </label>
                    </div>

                    {/* Per-Invoice Payment Method Quick Toggles */}
                    <div className="border-t border-slate-200 pt-3">
                      <div className="text-xs font-bold text-slate-800">
                        Accepted Payment Methods for This Job
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {(['eTransfer', 'paypal', 'cash', 'cheque', 'other'] as PaymentMethodKey[]).map(
                          (mKey) => {
                            const active = inv.enabledPaymentMethods[mKey];
                            return (
                              <button
                                key={mKey}
                                type="button"
                                onClick={() =>
                                  updateInvoice(inv.id, (c) => ({
                                    ...c,
                                    enabledPaymentMethods: {
                                      ...c.enabledPaymentMethods,
                                      [mKey]: !active,
                                    },
                                  }))
                                }
                                className={`min-h-[40px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                                  active
                                    ? 'border-emerald-700 bg-emerald-700 text-white'
                                    : 'border-slate-300 bg-white text-slate-600'
                                }`}
                              >
                                {getPaymentMethodDisplayName(mKey, bp)}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>

                    {/* Client-visible & Private Notes */}
                    <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="text-xs font-medium text-slate-600">
                          Client-Visible Notes (shown on invoice & PDF)
                        </span>
                        <textarea
                          rows={2}
                          value={inv.clientNotes}
                          onChange={(e) =>
                            updateInvoice(inv.id, (c) => ({ ...c, clientNotes: e.target.value }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-slate-600">
                          Private Job Notes (never shown to clients)
                        </span>
                        <textarea
                          rows={2}
                          value={inv.privateNotes}
                          onChange={(e) =>
                            updateInvoice(inv.id, (c) => ({ ...c, privateNotes: e.target.value }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* PRINT / SAVE PDF INVOICE SHEET MODAL */}
      {printingItem && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs print:static print:bg-white print:p-0"
          role="dialog"
          aria-modal="true"
          aria-label="Printable Invoice"
        >
          <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl print-sheet relative">
            <div className="no-print mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="font-display text-base font-bold text-slate-900">
                Invoice {printingItem.invoice.refCode} Print Preview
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
                  onClick={() => setPrintInvoiceId(null)}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 text-slate-700"
                  aria-label="Close print preview"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-5 text-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h1 className="font-display text-2xl font-bold">
                    {bp.businessName.trim() || 'FairQuote ON Trade Services'}
                  </h1>
                  <p className="mt-1 text-xs text-slate-600">
                    {[
                      bp.town,
                      bp.phone,
                      printingItem.invoice.applyHst && bp.hstNumber
                        ? `HST # ${bp.hstNumber}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-mono text-base font-bold">
                    INVOICE {printingItem.invoice.refCode}
                  </div>
                  <div className="text-xs text-slate-600">
                    Issued: {printingItem.invoice.issueDate} · Due: {printingItem.invoice.dueDate}
                  </div>
                  {printingItem.fin.remainingBalance <= 0.01 && (
                    <div className="mt-2 inline-block rounded-lg border-2 border-emerald-700 px-3 py-0.5 font-display text-sm font-extrabold tracking-wider text-emerald-800">
                      PAID
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                <div>
                  <div className="font-semibold text-slate-500">Bill To</div>
                  <div className="text-sm font-bold">{printingItem.invoice.clientName}</div>
                  {printingItem.invoice.clientContact && (
                    <div className="text-slate-600">{printingItem.invoice.clientContact}</div>
                  )}
                  {printingItem.invoice.jobAddress && (
                    <div className="text-slate-600">{printingItem.invoice.jobAddress}</div>
                  )}
                </div>
                <div>
                  <div className="font-semibold text-slate-500">Job</div>
                  <div className="text-sm font-bold">{printingItem.invoice.jobTitle}</div>
                </div>
              </div>

              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-300 text-left text-slate-600">
                    <th className="py-2 font-semibold">Description</th>
                    <th className="py-2 text-right font-semibold">Qty</th>
                    <th className="py-2 text-right font-semibold">Rate</th>
                    <th className="py-2 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {printingItem.invoice.lineItems.map((li) => (
                    <tr key={li.id}>
                      <td className="py-2.5 pr-3">{li.description}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{li.qty}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">
                        {formatCAD(li.unitPriceCAD)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                        {formatCAD(li.qty * li.unitPriceCAD)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="ml-auto max-w-xs space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="font-mono tabular-nums">
                    {formatCAD(printingItem.fin.rawSubtotal)}
                  </span>
                </div>
                {printingItem.fin.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-800">
                    <span>Discount</span>
                    <span className="font-mono tabular-nums">
                      -{formatCAD(printingItem.fin.discountAmount)}
                    </span>
                  </div>
                )}
                {printingItem.invoice.applyHst && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Ontario HST (13%)</span>
                    <span className="font-mono tabular-nums">
                      {formatCAD(printingItem.fin.hstAmount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-300 pt-1.5 font-bold text-sm">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">
                    {formatCAD(printingItem.fin.grandTotal)}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-800">
                  <span>Paid Received</span>
                  <span className="font-mono tabular-nums">
                    {formatCAD(printingItem.fin.paidTotal)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold">
                  <span>Balance Due</span>
                  <span className="font-mono tabular-nums">
                    {formatCAD(printingItem.fin.remainingBalance)}
                  </span>
                </div>
              </div>

              {printingItem.invoice.clientNotes && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Notes: </span>
                  {printingItem.invoice.clientNotes}
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <div className="font-semibold text-slate-900">Accepted Payment Methods</div>
                {buildAcceptedPaymentInstructions(
                  printingItem.invoice.enabledPaymentMethods,
                  bp
                ).length > 0 ? (
                  <ul className="mt-1 space-y-0.5">
                    {buildAcceptedPaymentInstructions(
                      printingItem.invoice.enabledPaymentMethods,
                      bp
                    ).map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-slate-500">
                    Contact {bp.businessName.trim() || 'provider'} for payment instructions.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
