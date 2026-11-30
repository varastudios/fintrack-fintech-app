import React, { useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  Wallet,
  TrendingDown,
  FileDown,
  FileSpreadsheet,
  SlidersHorizontal,
  PauseCircle,
  PlayCircle,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { SpendVelocityChart, CircularProgressRing } from '../components/Charts';
import { CategoryIcon } from '../components/CategoryIcon';
import { exportTransactionsCsv, formatCurrency, getCategoryAccent } from '../lib/formatters';
import type {
  CurrencyCode,
  FinanceTransaction,
  FixedSubscription,
  UserProfile,
} from '../types/finance';

type PeriodFilter = 'Week' | 'Month' | 'Quarter' | 'Year';

interface InsightsViewProps {
  uid: string;
  profile: UserProfile;
  transactions: FinanceTransaction[];
  subscriptions: FixedSubscription[];
  isDemo?: boolean;
  onDemoToggleSubscription?: (subId: string) => void;
}

export function InsightsView({
  uid,
  profile,
  transactions,
  subscriptions,
  isDemo,
  onDemoToggleSubscription,
}: InsightsViewProps) {
  const [period, setPeriod] = useState<PeriodFilter>('Month');
  const [hideValues, setHideValues] = useState(false);
  const [showSubDrawer, setShowSubDrawer] = useState(false);

  const currency: CurrencyCode = profile.currency || 'USD';

  const periodFactor: Record<PeriodFilter, number> = {
    Week: 0.25,
    Month: 1,
    Quarter: 3,
    Year: 12,
  };

  const { totalSpent, totalIncome, categories } = useMemo(() => {
    const expenses = transactions.filter((t) => t.type === 'expense');
    const incomes = transactions.filter((t) => t.type === 'income');

    const rawSpent = expenses.reduce((sum, t) => sum + t.netAmount, 0);
    const rawIncome = incomes.reduce((sum, t) => sum + t.amount, 0);
    const factor = periodFactor[period];

    const byCat = new Map<string, number>();
    for (const tx of expenses) {
      byCat.set(tx.category, (byCat.get(tx.category) ?? 0) + tx.netAmount * factor);
    }

    const totalForShare = Array.from(byCat.values()).reduce((a, b) => a + b, 0) || 1;
    const catList = Array.from(byCat.entries())
      .map(([name, amount]) => ({
        name,
        amount,
        sharePct: Math.round((amount / totalForShare) * 100),
      }))
      .sort((a, b) => b.amount - a.amount);

    return {
      totalSpent: rawSpent * factor,
      totalIncome: rawIncome * factor,
      categories: catList,
    };
  }, [transactions, period]);

  const netSurplus = totalIncome - totalSpent;
  const savedPct = totalIncome > 0 ? Math.max(0, Math.round((netSurplus / totalIncome) * 100)) : 0;
  const incomeBarPct =
    totalIncome + totalSpent > 0
      ? Math.round((totalIncome / (totalIncome + totalSpent)) * 100)
      : 65;

  const velocitySeries = useMemo(() => {
    const base = totalSpent || 3210;
    if (period === 'Week') {
      return {
        labels: ['Mon', 'Wed', 'Fri', 'Sun'],
        values: [base * 0.2, base * 0.34, base * 0.22, base * 0.24],
        cap: (profile.monthlyBudgetCap || 4500) * 0.25,
      };
    }
    if (period === 'Quarter') {
      return {
        labels: ['Month 1', 'Month 2', 'Month 3', 'Current'],
        values: [base * 0.23, base * 0.26, base * 0.24, base * 0.27],
        cap: (profile.monthlyBudgetCap || 4500) * 0.9,
      };
    }
    if (period === 'Year') {
      return {
        labels: ['Q1', 'Q2', 'Q3', 'Q4 (Current)'],
        values: [base * 0.22, base * 0.26, base * 0.24, base * 0.28],
        cap: (profile.monthlyBudgetCap || 4500) * 3,
      };
    }
    return {
      labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4 (Current)'],
      values: [base * 0.21, base * 0.27, base * 0.23, base * 0.29],
      cap: (profile.monthlyBudgetCap || 4500) * 0.78,
    };
  }, [totalSpent, period, profile.monthlyBudgetCap]);

  const activeSubs = subscriptions.filter((s) => s.status === 'active');
  const totalSubMonthly = activeSubs.reduce((sum, s) => sum + s.amount, 0);
  const unusedCandidate = activeSubs.find((s) => s.unusedDays >= 20) || activeSubs[0];

  const handleToggleSubscription = async (sub: FixedSubscription) => {
    if (isDemo && onDemoToggleSubscription) {
      onDemoToggleSubscription(sub.id);
      return;
    }
    const nextStatus = sub.status === 'active' ? 'paused' : 'active';
    const path = `users/${uid}/subscriptions/${sub.id}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'subscriptions', sub.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#22D392]">
            FINTRACK CAPITAL
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Analytics
          </h1>
        </div>

        {/* Period Segmented Tabs */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-[#0E1A1C] border border-white/[0.08] rounded-2xl w-full sm:w-auto sm:min-w-[320px]">
          {(['Week', 'Month', 'Quarter', 'Year'] as PeriodFilter[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setPeriod(tab)}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                period === tab
                  ? 'bg-[#22D392] text-[#051B14]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Spend Velocity & Net Surplus */}
        <div className="lg:col-span-7 space-y-5">
          <section className="bg-[#0E1A1C] border border-white/[0.08] rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-slate-400 font-medium tracking-wide uppercase">
                  Total Spent This {period}
                </p>
                <div className="flex items-center gap-3 mt-1">
                  <span className="font-display text-3xl font-bold text-white font-mono tabular-nums">
                    {formatCurrency(totalSpent, currency, { hideValue: hideValues })}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHideValues((v) => !v)}
                    className="min-h-[36px] min-w-[36px] rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 cursor-pointer"
                    aria-label="Toggle value visibility"
                  >
                    {hideValues ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#22D392]/15 text-[#22D392] text-xs font-mono font-semibold">
                <TrendingDown className="w-3.5 h-3.5" />
                -8.4%
              </span>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#22D392]" />
                Current Velocity
              </span>
              <span className="font-mono tabular-nums">
                Safe Budget Cap ({formatCurrency(velocitySeries.cap, currency, { compact: true })})
              </span>
            </div>

            <SpendVelocityChart
              labels={velocitySeries.labels}
              values={velocitySeries.values}
              budgetCap={velocitySeries.cap}
            />
          </section>

          {/* Net Surplus Card */}
          <section className="bg-[#0E1A1C] border border-white/[0.08] rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-[#22D392]">
                  <Wallet className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-xs text-slate-400 font-medium">NET SURPLUS</p>
                  <p className="font-mono text-xl font-bold text-[#22D392] tabular-nums">
                    {formatCurrency(netSurplus, currency, { showSign: true, hideValue: hideValues })}
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono font-semibold text-slate-200 bg-white/5 px-3 py-1.5 rounded-xl">
                {savedPct}% Saved
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full bg-rose-400/80 overflow-hidden">
              <div
                className="h-full bg-[#22D392] transition-all duration-300"
                style={{ width: `${incomeBarPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="text-[#22D392]">
                Income: {formatCurrency(totalIncome, currency, { hideValue: hideValues })}
              </span>
              <span className="text-rose-400">
                Spent: {formatCurrency(totalSpent, currency, { hideValue: hideValues })}
              </span>
            </div>
          </section>

          {/* Fixed Subscriptions & Export */}
          <section className="bg-[#0E1A1C] border border-white/[0.08] rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Fixed Subscriptions</h2>
              <span className="text-xs font-medium text-[#22D392]">
                {activeSubs.length} Active
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 bg-[#132225] rounded-2xl p-4">
              <div className="flex items-center -space-x-2">
                {subscriptions.slice(0, 6).map((sub) => (
                  <span
                    key={sub.id}
                    className={`w-9 h-9 rounded-full border-2 border-[#132225] flex items-center justify-center text-xs font-bold text-white ${
                      sub.status === 'paused' ? 'opacity-40 grayscale' : ''
                    }`}
                    style={{ backgroundColor: sub.colorHex }}
                    title={sub.name}
                  >
                    {sub.name.slice(0, 1)}
                  </span>
                ))}
              </div>
              <div className="text-right">
                <p className="font-mono text-xl font-bold text-white tabular-nums">
                  {formatCurrency(totalSubMonthly, currency, { hideValue: hideValues })}
                </p>
                <p className="text-xs text-slate-400">per month</p>
              </div>
            </div>

            {unusedCandidate && (
              <div className="rounded-2xl bg-[#132225] border border-rose-500/25 p-4 space-y-2">
                <p className="text-xs font-semibold text-rose-300">
                  Optimization Opportunity
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {unusedCandidate.unusedDays > 0
                    ? `Low activity logged on ${unusedCandidate.name} over the last ${unusedCandidate.unusedDays} days. Pausing this tier saves ${formatCurrency(unusedCandidate.amount, currency)}/mo.`
                    : `Review ${subscriptions.length} recurring plans totaling ${formatCurrency(totalSubMonthly, currency)}/mo.`}
                </p>
                <button
                  type="button"
                  onClick={() => setShowSubDrawer(true)}
                  className="text-xs font-semibold text-[#22D392] hover:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Manage Subscriptions</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] rounded-2xl bg-[#132225] hover:bg-[#192D30] border border-white/10 text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <FileDown className="w-4 h-4 text-[#22D392]" />
                <span>Export PDF</span>
              </button>
              <button
                type="button"
                onClick={() => exportTransactionsCsv(transactions)}
                className="min-h-[44px] rounded-2xl bg-[#132225] hover:bg-[#192D30] border border-white/10 text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#22D392]" />
                <span>Export CSV</span>
              </button>
            </div>
          </section>
        </div>

        {/* Right: Top Categories */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">Top Categories</h2>
            <span className="text-xs text-slate-400">{categories.length} Monitored</span>
          </div>

          <div className="space-y-2.5">
            {categories.map((cat) => {
              const accent = getCategoryAccent(cat.name);
              return (
                <div
                  key={cat.name}
                  className="bg-[#0E1A1C] border border-white/[0.07] rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <CircularProgressRing
                      percent={cat.sharePct}
                      size={46}
                      strokeWidth={3.5}
                      color={accent.stroke}
                    >
                      <span className={accent.text}>
                        <CategoryIcon category={cat.name} className="w-4 h-4" />
                      </span>
                    </CircularProgressRing>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-white truncate">
                        {cat.name}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {cat.sharePct}% of total spend
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-bold text-white tabular-nums">
                      {formatCurrency(cat.amount, currency, { hideValue: hideValues })}
                    </p>
                    <p className={`font-mono text-xs tabular-nums ${accent.text}`}>
                      {cat.sharePct}%
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Manage Subscriptions Modal */}
      {showSubDrawer && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-[#0E1A1C] border border-white/10 rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Manage Subscriptions</h3>
              <button
                type="button"
                onClick={() => setShowSubDrawer(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/5 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5">
              {subscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className="p-3.5 rounded-2xl bg-[#132225] border border-white/5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                      style={{ backgroundColor: sub.colorHex }}
                    >
                      {sub.name.slice(0, 1)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{sub.name}</p>
                      <p className="text-xs text-slate-400 font-mono tabular-nums">
                        {formatCurrency(sub.amount, currency)}/{sub.billingCycle === 'monthly' ? 'mo' : 'yr'} ·{' '}
                        {sub.status === 'active' ? 'Active' : 'Paused'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleSubscription(sub)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      sub.status === 'active'
                        ? 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                        : 'bg-[#22D392]/15 text-[#22D392] hover:bg-[#22D392]/25'
                    }`}
                  >
                    {sub.status === 'active' ? (
                      <>
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>Resume</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
