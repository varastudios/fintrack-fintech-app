import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  MoreHorizontal,
  Lightbulb,
  Wallet,
  ChevronRight,
  Search,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { NetWorthSplineChart, CircularProgressRing } from '../components/Charts';
import { CategoryIcon } from '../components/CategoryIcon';
import { formatCurrency, formatShortDate, getCategoryAccent } from '../lib/formatters';
import type {
  AiInsightData,
  CurrencyCode,
  FinanceTransaction,
  TargetVault,
  UserProfile,
} from '../types/finance';

interface HomeViewProps {
  profile: UserProfile;
  netWorth: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  savingsRate: number;
  transactions: FinanceTransaction[];
  vaults: TargetVault[];
  aiInsight: AiInsightData | null;
  aiLoading: boolean;
  aiError: string | null;
  onRefreshInsight: () => void;
  onOpenQuickAdd: (initialType?: 'expense' | 'income' | 'transfer') => void;
  onSelectTransaction: (tx: FinanceTransaction) => void;
  onOpenVaultDeposit: (vault: TargetVault) => void;
  onNavigateTab: (tab: 'home' | 'insights' | 'budgets' | 'activity') => void;
  onOpenAdjustBudget: () => void;
}

export function HomeView({
  profile,
  netWorth,
  monthlyIncome,
  monthlyExpenses,
  savingsRate,
  transactions,
  vaults,
  aiInsight,
  aiLoading,
  aiError,
  onRefreshInsight,
  onOpenQuickAdd,
  onSelectTransaction,
  onOpenVaultDeposit,
  onNavigateTab,
  onOpenAdjustBudget,
}: HomeViewProps) {
  const [hideBalances, setHideBalances] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  const currency: CurrencyCode = profile.currency || 'USD';
  const firstName = profile.displayName.split(' ')[0] || 'Alex';

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const daysInMonth = 30;
  const dayOfMonth = Math.min(daysInMonth, new Date().getDate());
  const daysLeft = Math.max(1, daysInMonth - dayOfMonth);

  const cap = profile.monthlyBudgetCap || 4500;
  const budgetUsedPct = Math.min(100, Math.round((monthlyExpenses / cap) * 100));
  const budgetRemaining = Math.max(0, cap - monthlyExpenses);

  const filteredTx = searchQuery.trim()
    ? transactions.filter(
        (t) =>
          t.merchant.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.description.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : transactions;

  const recentTx = filteredTx.slice(0, 5);
  const featuredVaults = vaults.slice(0, 2);

  return (
    <div className="space-y-6">
      {/* Welcome Row */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 text-xs text-slate-400">
            <span>{todayStr}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#22D392] font-medium">Verified Pro</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
            Welcome back, {firstName}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            className={`min-h-[44px] min-w-[44px] rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
              searchOpen
                ? 'bg-[#22D392]/15 border-[#22D392]/40 text-[#22D392]'
                : 'bg-[#0E1A1C] border-white/10 text-slate-300 hover:text-white'
            }`}
            aria-label="Search transactions"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRefreshInsight}
            disabled={aiLoading}
            className="min-h-[44px] min-w-[44px] rounded-full bg-[#0E1A1C] border border-white/10 hover:border-[#22D392]/40 text-[#22D392] flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Refresh AI financial insight"
            title="Generate fresh AI insight"
          >
            <Sparkles className={`w-4 h-4 ${aiLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="bg-[#0E1A1C] border border-white/10 rounded-2xl p-2 flex items-center gap-2">
          <Search className="w-4 h-4 text-slate-400 ml-2 shrink-0" />
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter ledger by merchant, category, or note..."
            className="w-full min-h-[38px] bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="px-2.5 py-1 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {/* Responsive 2-column layout on large screens */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Net Worth + AI Insight + Monthly Cap */}
        <div className="lg:col-span-7 space-y-5">
          {/* Total Net Worth Hero Card */}
          <section className="bg-gradient-to-br from-[#0F2123] via-[#0E1A1C] to-[#0B1517] border border-white/[0.08] rounded-3xl p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-slate-400 font-medium tracking-wide">
                  <span>TOTAL NET WORTH</span>
                  <span className="px-1.5 py-0.5 rounded bg-white/5 text-[11px] font-mono text-slate-300">
                    {currency}
                  </span>
                </div>
                <div className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight tabular-nums font-mono">
                  {formatCurrency(netWorth, currency, { hideValue: hideBalances })}
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#22D392]">
                  <span className="font-mono tabular-nums">
                    +14.2% ({formatCurrency(netWorth * 0.124, currency, { showSign: true, hideValue: hideBalances })})
                  </span>
                  <span className="text-slate-400">past 90 days</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setHideBalances((v) => !v)}
                className="min-h-[44px] min-w-[44px] rounded-full bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                aria-label={hideBalances ? 'Show balances' : 'Hide balances'}
              >
                {hideBalances ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <NetWorthSplineChart
              points={[
                netWorth * 0.83,
                netWorth * 0.85,
                netWorth * 0.86,
                netWorth * 0.88,
                netWorth * 0.90,
                netWorth * 0.93,
                netWorth * 0.97,
                netWorth,
              ]}
            />

            {/* Quick Actions Row */}
            <div className="grid grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenQuickAdd('transfer')}
                className="min-h-[76px] rounded-2xl bg-[#132225] hover:bg-[#172B2E] border border-white/[0.05] flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-[#22D392]/15 text-[#22D392] flex items-center justify-center">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
                <span className="text-xs font-medium text-slate-200">Send</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenQuickAdd('income')}
                className="min-h-[76px] rounded-2xl bg-[#132225] hover:bg-[#172B2E] border border-white/[0.05] flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-white/10 text-slate-200 flex items-center justify-center">
                  <ArrowDownLeft className="w-4 h-4" />
                </span>
                <span className="text-xs font-medium text-slate-200">Request</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (vaults[0]) {
                    onOpenVaultDeposit(vaults[0]);
                  } else {
                    onOpenQuickAdd('income');
                  }
                }}
                className="min-h-[76px] rounded-2xl bg-[#132225] hover:bg-[#172B2E] border border-emerald-500/20 flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-[#22D392] text-[#051B14] flex items-center justify-center">
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                </span>
                <span className="text-xs font-semibold text-white">Deposit</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowMoreMenu((v) => !v)}
                  className="w-full h-full min-h-[76px] rounded-2xl bg-[#132225] hover:bg-[#172B2E] border border-white/[0.05] flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-full bg-white/10 text-slate-200 flex items-center justify-center">
                    <MoreHorizontal className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-medium text-slate-200">More</span>
                </button>
                {showMoreMenu && (
                  <div className="absolute right-0 top-full mt-2 w-44 rounded-2xl bg-[#132225] border border-white/10 shadow-2xl p-1.5 z-20">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        onOpenAdjustBudget();
                      }}
                      className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-white/5 rounded-xl cursor-pointer"
                    >
                      Adjust Monthly Cap
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        onNavigateTab('insights');
                      }}
                      className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-white/5 rounded-xl cursor-pointer"
                    >
                      View Analytics
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        onNavigateTab('budgets');
                      }}
                      className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-white/5 rounded-xl cursor-pointer"
                    >
                      Manage Vaults
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* 3-Column Cashflow Summary */}
            <div className="grid grid-cols-3 gap-2.5 pt-1">
              <div className="rounded-2xl bg-[#0B1618] border border-white/[0.05] p-3 text-center">
                <p className="text-[11px] text-slate-400">Income</p>
                <p className="font-mono text-sm sm:text-base font-bold text-[#22D392] tabular-nums mt-0.5">
                  {formatCurrency(monthlyIncome, currency, { showSign: true, hideValue: hideBalances })}
                </p>
              </div>
              <div className="rounded-2xl bg-[#0B1618] border border-white/[0.05] p-3 text-center">
                <p className="text-[11px] text-slate-400">Expenses</p>
                <p className="font-mono text-sm sm:text-base font-bold text-rose-400 tabular-nums mt-0.5">
                  {formatCurrency(-monthlyExpenses, currency, { hideValue: hideBalances })}
                </p>
              </div>
              <div className="rounded-2xl bg-[#0B1618] border border-white/[0.05] p-3 text-center">
                <p className="text-[11px] text-slate-400">Savings</p>
                <p className="font-mono text-sm sm:text-base font-bold text-white tabular-nums mt-0.5">
                  {hideBalances ? '••%' : `${savingsRate}%`}
                </p>
              </div>
            </div>
          </section>

          {/* AI Insight Card */}
          <section className="bg-[#0E1A1C] border border-white/[0.07] rounded-3xl p-5 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-[#22D392]/15 border border-[#22D392]/25 flex items-center justify-center text-[#22D392] shrink-0">
              <Lightbulb className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wide text-[#22D392]">
                  AI INSIGHT {aiInsight ? `· ${aiInsight.headline}` : ''}
                </span>
                <button
                  type="button"
                  onClick={onRefreshInsight}
                  disabled={aiLoading}
                  className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${aiLoading ? 'animate-spin' : ''}`} />
                  <span>{aiLoading ? 'Updating' : 'Refresh'}</span>
                </button>
              </div>

              {aiError ? (
                <p className="text-xs text-rose-300">{aiError}</p>
              ) : aiInsight ? (
                <p className="text-sm text-slate-200 leading-relaxed">
                  {aiInsight.message}
                </p>
              ) : (
                <p className="text-sm text-slate-200 leading-relaxed">
                  You are tracking at <span className="text-[#22D392] font-semibold">{savingsRate}% savings rate</span> this cycle. Preserving an extra{' '}
                  <span className="text-[#22D392] font-semibold font-mono">$240.00</span> accelerates your{' '}
                  <button
                    type="button"
                    onClick={() => onNavigateTab('budgets')}
                    className="underline decoration-[#22D392]/60 underline-offset-4 hover:text-white cursor-pointer"
                  >
                    {vaults[0]?.title || 'Tokyo Summer Trip'}
                  </button>{' '}
                  vault.
                </p>
              )}
            </div>
          </section>

          {/* Monthly Budget Cap Card */}
          <section
            onClick={() => onNavigateTab('budgets')}
            className="bg-[#0E1A1C] border border-white/[0.07] hover:border-white/15 rounded-3xl p-5 space-y-3 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center text-slate-300">
                  <Wallet className="w-4 h-4" />
                </span>
                <span className="font-display text-sm font-semibold text-white">
                  Monthly Budget Cap
                </span>
              </div>
              <div className="font-mono text-sm tabular-nums">
                <span className="font-bold text-white">
                  {formatCurrency(monthlyExpenses, currency, { hideValue: hideBalances })}
                </span>
                <span className="text-slate-400">
                  {' '}
                  / {formatCurrency(cap, currency, { hideValue: hideBalances })}
                </span>
              </div>
            </div>

            <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  budgetUsedPct >= 90 ? 'bg-rose-400' : 'bg-[#22D392]'
                }`}
                style={{ width: `${budgetUsedPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-[#22D392] font-medium">
                {budgetUsedPct}% used · {daysLeft} days left
              </span>
              <span className="text-slate-400 font-mono tabular-nums">
                {formatCurrency(budgetRemaining, currency, { hideValue: hideBalances })} remaining
              </span>
            </div>
          </section>
        </div>

        {/* Right Column: Target Vaults & Activity Ledger */}
        <div className="lg:col-span-5 space-y-6">
          {/* Target Vaults */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-baseline gap-2">
                <h2 className="font-display text-lg font-bold text-white">Target Vaults</h2>
                <span className="text-xs text-slate-400">{vaults.length} active</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('budgets')}
                className="text-xs font-semibold text-[#22D392] hover:text-emerald-300 inline-flex items-center gap-0.5 cursor-pointer"
              >
                <span>Manage</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {featuredVaults.map((vault) => {
                const pct = Math.min(100, Math.round((vault.currentAmount / vault.targetAmount) * 100));
                return (
                  <button
                    key={vault.id}
                    type="button"
                    onClick={() => onOpenVaultDeposit(vault)}
                    className="text-left bg-[#0E1A1C] hover:bg-[#132225] border border-white/[0.07] rounded-2xl p-4 space-y-3 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="w-9 h-9 rounded-xl bg-[#22D392]/15 text-[#22D392] flex items-center justify-center shrink-0">
                        <CategoryIcon category={vault.iconKey} className="w-4 h-4" />
                      </span>
                      <CircularProgressRing percent={pct} size={42} strokeWidth={3.5} />
                    </div>
                    <div>
                      <p className="font-display text-sm font-semibold text-white truncate">
                        {vault.title}
                      </p>
                      <p className="font-mono text-xs text-slate-400 tabular-nums mt-0.5">
                        {formatCurrency(vault.currentAmount, currency, { compact: true, hideValue: hideBalances })} /{' '}
                        {formatCurrency(vault.targetAmount, currency, { compact: true, hideValue: hideBalances })}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Activity Ledger */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-baseline gap-2">
                <h2 className="font-display text-lg font-bold text-white">Activity Ledger</h2>
                <span className="text-xs text-slate-400">{transactions.length} entries</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('activity')}
                className="text-xs font-semibold text-[#22D392] hover:text-emerald-300 inline-flex items-center gap-0.5 cursor-pointer"
              >
                <span>View All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {recentTx.length === 0 ? (
              <div className="bg-[#0E1A1C] border border-white/[0.07] rounded-2xl p-6 text-center space-y-2">
                <p className="text-sm text-slate-300">No matching transactions found.</p>
                <button
                  type="button"
                  onClick={() => onOpenQuickAdd('expense')}
                  className="text-xs font-semibold text-[#22D392] hover:underline cursor-pointer"
                >
                  + Add Transaction
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {recentTx.map((tx) => {
                  const accent = getCategoryAccent(tx.category);
                  const isIncome = tx.type === 'income';
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => onSelectTransaction(tx)}
                      className="w-full text-left bg-[#0E1A1C] hover:bg-[#132225] border border-white/[0.06] rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-10 h-10 rounded-xl ${accent.bg} ${accent.text} flex items-center justify-center shrink-0`}
                        >
                          <CategoryIcon category={tx.category} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-display text-sm font-semibold text-white truncate">
                              {tx.merchant}
                            </p>
                            {tx.repeatCycle !== 'none' && (
                              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                                · Auto
                              </span>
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
                            isIncome ? 'text-[#22D392]' : 'text-slate-100'
                          }`}
                        >
                          {formatCurrency(isIncome ? tx.amount : -tx.amount, currency, {
                            showSign: isIncome,
                            hideValue: hideBalances,
                          })}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">{tx.category}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
