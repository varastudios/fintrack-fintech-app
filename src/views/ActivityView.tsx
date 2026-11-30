import React, { useMemo, useState } from 'react';
import { Search, FileSpreadsheet, Plus, Users } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import {
  exportTransactionsCsv,
  formatCurrency,
  formatShortDate,
  getCategoryAccent,
} from '../lib/formatters';
import type { CurrencyCode, FinanceTransaction } from '../types/finance';

interface ActivityViewProps {
  currency: CurrencyCode;
  transactions: FinanceTransaction[];
  onSelectTransaction: (tx: FinanceTransaction) => void;
  onOpenQuickAdd: () => void;
}

export function ActivityView({
  currency,
  transactions,
  onSelectTransaction,
  onOpenQuickAdd,
}: ActivityViewProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income' | 'transfer'>('all');

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        tx.merchant.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        tx.description.toLowerCase().includes(q) ||
        tx.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [transactions, typeFilter, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#22D392]">
            REAL-TIME LEDGER
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Activity
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportTransactionsCsv(filtered)}
            className="min-h-[42px] px-4 rounded-xl bg-[#0E1A1C] border border-white/10 hover:border-white/20 text-xs font-semibold text-slate-200 inline-flex items-center gap-2 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#22D392]" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="min-h-[42px] px-4 rounded-xl bg-[#22D392] hover:bg-[#1EC085] text-[#051B14] font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add Entry</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="flex-1 bg-[#0E1A1C] border border-white/[0.08] rounded-2xl px-3.5 flex items-center gap-2.5">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search merchant, category, or #tag..."
            className="w-full min-h-[44px] bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
          />
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 bg-[#0E1A1C] border border-white/[0.08] rounded-2xl md:w-80">
          {(['all', 'expense', 'income', 'transfer'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`min-h-[38px] rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${
                typeFilter === t
                  ? 'bg-[#22D392] text-[#051B14]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Ledger Rows */}
      {filtered.length === 0 ? (
        <div className="bg-[#0E1A1C] border border-white/[0.07] rounded-3xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-300">No ledger entries match your current filter.</p>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="min-h-[42px] px-5 rounded-xl bg-[#22D392] text-[#051B14] font-display font-bold text-xs cursor-pointer"
          >
            Log First Entry
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((tx) => {
            const accent = getCategoryAccent(tx.category);
            const isIncome = tx.type === 'income';
            return (
              <button
                key={tx.id}
                type="button"
                onClick={() => onSelectTransaction(tx)}
                className="text-left bg-[#0E1A1C] hover:bg-[#132225] border border-white/[0.07] rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className={`w-11 h-11 rounded-xl ${accent.bg} ${accent.text} flex items-center justify-center shrink-0`}
                  >
                    <CategoryIcon category={tx.category} className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-display text-sm font-semibold text-white truncate">
                        {tx.merchant}
                      </p>
                      {tx.splitEnabled && (
                        <Users className="w-3.5 h-3.5 text-[#22D392] shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      {tx.description} · {formatShortDate(tx.dateIso)}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p
                    className={`font-mono text-sm font-bold tabular-nums ${
                      isIncome ? 'text-[#22D392]' : 'text-white'
                    }`}
                  >
                    {formatCurrency(isIncome ? tx.amount : -tx.amount, currency, {
                      showSign: isIncome,
                    })}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {tx.splitEnabled
                      ? `Net ${formatCurrency(tx.netAmount, currency)}`
                      : tx.category}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
