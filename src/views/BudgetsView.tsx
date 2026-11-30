import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Wallet,
  ChevronRight,
  Plus,
  Calendar,
  Zap,
  RefreshCw,
  Bot,
  AlertTriangle,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { CategoryIcon } from '../components/CategoryIcon';
import { formatCurrency } from '../lib/formatters';
import type {
  CategoryBudget,
  CurrencyCode,
  FinanceTransaction,
  TargetVault,
  UserProfile,
} from '../types/finance';

interface BudgetsViewProps {
  uid: string;
  profile: UserProfile;
  budgets: CategoryBudget[];
  vaults: TargetVault[];
  transactions: FinanceTransaction[];
  isDemo?: boolean;
  onDemoToggleAutomation?: (field: 'roundUpEnabled' | 'payYourselfFirstEnabled', nextVal: boolean) => void;
  onOpenAdjustBudget: () => void;
  onOpenNewGoal: () => void;
  onOpenVaultDeposit: (vault: TargetVault) => void;
}

export function BudgetsView({
  uid,
  profile,
  budgets,
  vaults,
  transactions,
  isDemo,
  onDemoToggleAutomation,
  onOpenAdjustBudget,
  onOpenNewGoal,
  onOpenVaultDeposit,
}: BudgetsViewProps) {
  const [hideValues, setHideValues] = useState(false);

  const currency: CurrencyCode = profile.currency || 'USD';
  const monthlyCap = profile.monthlyBudgetCap || 4500;
  const totalSpent = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.netAmount, 0);

  const remaining = Math.max(0, monthlyCap - totalSpent);
  const leftPct = Math.max(0, Math.round((remaining / monthlyCap) * 100));
  const usedPct = Math.min(100, Math.round((totalSpent / monthlyCap) * 100));

  const daysInMonth = 30;
  const dayOfMonth = Math.min(daysInMonth, new Date().getDate());
  const daysLeft = Math.max(1, daysInMonth - dayOfMonth);
  const safePace = remaining / daysLeft;

  const monthTitle = new Date()
    .toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    .toUpperCase();

  const getSpentForBudget = (categoryKey: string) => {
    return transactions
      .filter((t) => {
        if (t.type !== 'expense') return false;
        if (categoryKey === 'Dining') {
          return t.category === 'Dining' || t.category === 'Groceries';
        }
        if (categoryKey === 'Housing') {
          return t.category === 'Housing' || t.category === 'Bills';
        }
        return t.category === categoryKey;
      })
      .reduce((sum, t) => sum + t.netAmount, 0);
  };

  const totalAccumulated = vaults.reduce((sum, v) => sum + v.currentAmount, 0);

  const handleToggleAutomation = async (
    field: 'roundUpEnabled' | 'payYourselfFirstEnabled',
    nextVal: boolean
  ) => {
    if (isDemo && onDemoToggleAutomation) {
      onDemoToggleAutomation(field, nextVal);
      return;
    }
    const path = `users/${uid}`;
    try {
      await updateDoc(doc(db, 'users', uid), {
        [field]: nextVal,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#22D392]">
            FINTRACK CAPITAL
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Budgets
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenAdjustBudget}
          className="min-h-[40px] px-4 rounded-xl bg-[#0E1A1C] border border-white/10 hover:border-[#22D392]/40 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
        >
          Adjust Caps
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Monthly Allocation + Category Limits + Auto-Save */}
        <div className="lg:col-span-6 space-y-6">
          {/* Monthly Allocation Hero Card */}
          <section className="bg-gradient-to-br from-[#0F2123] via-[#0E1A1C] to-[#0B1517] border border-white/[0.08] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-300">
                <Wallet className="w-4 h-4 text-[#22D392]" />
                <span>{monthTitle} ALLOCATION</span>
              </div>
              <span className="text-xs font-medium text-[#22D392]">
                {daysLeft} Days Left
              </span>
            </div>

            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-400">Remaining to Spend</p>
                <p className="font-display text-3xl sm:text-4xl font-bold text-white font-mono tabular-nums mt-0.5">
                  {formatCurrency(remaining, currency, { hideValue: hideValues })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHideValues((v) => !v)}
                className="min-h-[44px] min-w-[44px] rounded-full bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
                aria-label="Toggle visibility"
              >
                {hideValues ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="text-slate-300">
                {formatCurrency(totalSpent, currency, { hideValue: hideValues })} spent
              </span>
              <span className="text-[#22D392] font-semibold">
                {leftPct}% left of {formatCurrency(monthlyCap, currency, { compact: true, hideValue: hideValues })}
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  usedPct >= 90 ? 'bg-rose-400' : 'bg-[#22D392]'
                }`}
                style={{ width: `${usedPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400">
              <span className="text-[#22D392]">
                Safe pace: {formatCurrency(safePace, currency, { hideValue: hideValues })}/day
              </span>
              <span>Cap: {formatCurrency(monthlyCap, currency, { hideValue: hideValues })}</span>
            </div>
          </section>

          {/* Category Limits */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-baseline gap-2">
                <h2 className="font-display text-lg font-bold text-white">Category Limits</h2>
                <span className="text-xs text-slate-400">{budgets.length} tracked</span>
              </div>
              <button
                type="button"
                onClick={onOpenAdjustBudget}
                className="text-xs font-semibold text-[#22D392] hover:text-emerald-300 inline-flex items-center gap-0.5 cursor-pointer"
              >
                <span>Adjust Limits</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {budgets.map((b) => {
                const spent = getSpentForBudget(b.categoryKey);
                const pct = Math.min(100, Math.round((spent / b.limitAmount) * 100));
                const leftAmt = Math.max(0, b.limitAmount - spent);
                const isNearCap = pct >= 85 && pct < 100;
                const isFull = pct >= 100;

                return (
                  <div
                    key={b.id}
                    className="bg-[#0E1A1C] border border-white/[0.07] rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isNearCap
                              ? 'bg-rose-500/15 text-rose-400'
                              : 'bg-[#22D392]/15 text-[#22D392]'
                          }`}
                        >
                          <CategoryIcon category={b.iconKey} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="font-display text-sm font-semibold text-white truncate">
                            {b.name}
                          </p>
                          <p
                            className={`text-xs flex items-center gap-1 mt-0.5 ${
                              isNearCap
                                ? 'text-rose-400'
                                : isFull
                                ? 'text-[#22D392]'
                                : 'text-slate-400'
                            }`}
                          >
                            {isNearCap && <AlertTriangle className="w-3 h-3 shrink-0" />}
                            {isFull && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                            {!isNearCap && !isFull && <Clock className="w-3 h-3 shrink-0" />}
                            <span>
                              {isFull
                                ? 'Fully allocated'
                                : `${formatCurrency(leftAmt, currency, { hideValue: hideValues })} left · ${pct}% spent`}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <p className="text-sm font-bold text-white">
                          {formatCurrency(spent, currency, { hideValue: hideValues })}
                        </p>
                        <p className="text-xs text-slate-400">
                          of {formatCurrency(b.limitAmount, currency, { hideValue: hideValues })}
                        </p>
                      </div>
                    </div>

                    <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isNearCap ? 'bg-rose-400' : 'bg-[#22D392]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Auto-Save Automation */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#22D392]" />
                <h2 className="font-display text-lg font-bold text-white">
                  Auto-Save Automation
                </h2>
              </div>
              <span className="text-xs font-medium text-[#22D392]">
                {(profile.roundUpEnabled ? 1 : 0) + (profile.payYourselfFirstEnabled ? 1 : 0)} Active
              </span>
            </div>

            <div className="space-y-2.5">
              <div className="bg-[#0E1A1C] border border-white/[0.07] rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-white/5 text-[#22D392] flex items-center justify-center shrink-0">
                    <RefreshCw className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-white">
                      Round-up Spare Change
                    </p>
                    <p className="text-xs text-[#22D392] font-mono tabular-nums mt-0.5">
                      +{formatCurrency(profile.autoSavedThisMonth || 0, currency, { hideValue: hideValues })} auto-saved this month
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={profile.roundUpEnabled}
                  onClick={() =>
                    handleToggleAutomation('roundUpEnabled', !profile.roundUpEnabled)
                  }
                  className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                    profile.roundUpEnabled ? 'bg-[#22D392]' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-[#071112] transition-transform ${
                      profile.roundUpEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="bg-[#0E1A1C] border border-white/[0.07] rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-white/5 text-[#22D392] flex items-center justify-center shrink-0">
                    <Wallet className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-white">
                      Pay Yourself First
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Auto-deposits {profile.payYourselfFirstPct || 20}% on payday
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={profile.payYourselfFirstEnabled}
                  onClick={() =>
                    handleToggleAutomation(
                      'payYourselfFirstEnabled',
                      !profile.payYourselfFirstEnabled
                    )
                  }
                  className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                    profile.payYourselfFirstEnabled ? 'bg-[#22D392]' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-[#071112] transition-transform ${
                      profile.payYourselfFirstEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Right: Dedicated Goals */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-white">Dedicated Goals</h2>
              <p className="text-xs text-slate-400 font-mono tabular-nums">
                {formatCurrency(totalAccumulated, currency, { hideValue: hideValues })} total accumulated
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenNewGoal}
              className="min-h-[40px] px-4 rounded-xl bg-[#22D392] hover:bg-[#1EC085] text-[#051B14] font-display font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>New Goal</span>
            </button>
          </div>

          <div className="space-y-3.5">
            {vaults.map((vault) => {
              const pct = Math.min(100, Math.round((vault.currentAmount / vault.targetAmount) * 100));
              return (
                <div
                  key={vault.id}
                  className="bg-[#0E1A1C] border border-white/[0.08] rounded-3xl p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {vault.imageUrl ? (
                        <img
                          src={vault.imageUrl}
                          alt={vault.title}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-2xl object-cover border border-white/10 shrink-0"
                        />
                      ) : (
                        <span className="w-12 h-12 rounded-2xl bg-[#22D392]/15 text-[#22D392] flex items-center justify-center shrink-0">
                          <CategoryIcon category={vault.iconKey} className="w-5 h-5" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-bold text-white truncate">
                          {vault.title}
                        </h3>
                        <p className="text-xs text-slate-400 inline-flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3 shrink-0" />
                          <span className="truncate">{vault.subtitle}</span>
                        </p>
                      </div>
                    </div>

                    <span className="font-mono text-base font-bold text-[#22D392] tabular-nums shrink-0">
                      {pct}%
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span>
                      <strong className="text-white">
                        {formatCurrency(vault.currentAmount, currency, { hideValue: hideValues })}
                      </strong>{' '}
                      <span className="text-slate-400">saved</span>
                    </span>
                    <span className="text-slate-400">
                      Target {formatCurrency(vault.targetAmount, currency, { hideValue: hideValues })}
                    </span>
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#22D392] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="text-xs text-slate-400 inline-flex items-center gap-1.5 truncate">
                      <Zap className="w-3.5 h-3.5 text-[#22D392] shrink-0" />
                      <span className="truncate">{vault.targetDateLabel}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenVaultDeposit(vault)}
                      className="text-xs font-semibold text-[#22D392] hover:text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Boost Deposit →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
