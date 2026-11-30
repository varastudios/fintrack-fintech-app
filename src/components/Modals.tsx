import React, { useState } from 'react';
import { X, ArrowUpRight, ShieldCheck, Laptop, Plane, TrendingUp, Check } from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatCurrency } from '../lib/formatters';
import {
  FIELD_LIMITS,
  type CategoryBudget,
  type CurrencyCode,
  type TargetVault,
} from '../types/finance';

export function VaultDepositModal({
  uid,
  vault,
  currency,
  isDemo,
  onDemoDeposit,
  onClose,
}: {
  uid: string;
  vault: TargetVault;
  currency: CurrencyCode;
  isDemo?: boolean;
  onDemoDeposit?: (vaultId: string, amount: number) => void;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState('250');
  const [saving, setSaving] = useState(false);

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    if (isDemo && onDemoDeposit) {
      onDemoDeposit(vault.id, numeric);
      onClose();
      return;
    }
    setSaving(true);
    const path = `users/${uid}/vaults/${vault.id}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'vaults', vault.id), {
        currentAmount: Number((vault.currentAmount + numeric).toFixed(2)),
        updatedAt: serverTimestamp(),
      });
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-[#0E1A1C] border border-white/10 rounded-t-3xl sm:rounded-3xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-[#22D392] font-semibold">Boost Target Vault</p>
            <h3 className="font-display text-lg font-bold text-white">{vault.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
            aria-label="Close deposit modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-[#132225] rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">Current Balance</p>
            <p className="font-mono text-lg font-bold text-white tabular-nums">
              {formatCurrency(vault.currentAmount, currency)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-400">Target</p>
            <p className="font-mono text-sm font-medium text-slate-300 tabular-nums">
              {formatCurrency(vault.targetAmount, currency)}
            </p>
          </div>
        </div>

        <form onSubmit={handleDeposit} className="space-y-4">
          <div>
            <label className="block text-xs text-slate-400 mb-2">Deposit Amount ({currency})</label>
            <input
              type="number"
              step="0.01"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-[#071112] border border-white/10 focus:border-[#22D392] outline-none font-mono text-xl font-bold text-white tabular-nums"
            />
            <div className="flex gap-2 mt-2.5">
              {['50', '100', '250', '500'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(preset)}
                  className="flex-1 min-h-[38px] rounded-xl bg-white/5 hover:bg-white/10 text-xs font-mono font-semibold text-slate-200 transition-colors cursor-pointer"
                >
                  +${preset}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-2xl bg-[#22D392] hover:bg-[#1EC085] disabled:opacity-50 text-[#051B14] font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>{saving ? 'Transferring...' : 'Confirm Vault Deposit'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

export function NewGoalModal({
  uid,
  currency,
  isDemo,
  onDemoCreateGoal,
  onClose,
}: {
  uid: string;
  currency: CurrencyCode;
  isDemo?: boolean;
  onDemoCreateGoal?: (goal: Omit<TargetVault, 'id' | 'uid'>) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('High-yield target goal');
  const [targetAmount, setTargetAmount] = useState('5000');
  const [initialAmount, setInitialAmount] = useState('500');
  const [autoSaveMonthly, setAutoSaveMonthly] = useState('200');
  const [iconKey, setIconKey] = useState('plane');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const goalPayload = {
      title: title.trim().slice(0, FIELD_LIMITS.VAULT_TITLE_MAX),
      subtitle: subtitle.trim().slice(0, FIELD_LIMITS.VAULT_SUBTITLE_MAX),
      targetAmount: Math.max(1, Number(targetAmount) || 1000),
      currentAmount: Math.max(0, Number(initialAmount) || 0),
      apy: 4.5,
      autoSaveMonthly: Math.max(0, Number(autoSaveMonthly) || 0),
      targetDateLabel: `Auto-save $${Math.max(0, Number(autoSaveMonthly) || 0)}/mo active`,
      iconKey,
    };
    if (isDemo && onDemoCreateGoal) {
      onDemoCreateGoal(goalPayload);
      onClose();
      return;
    }
    setSaving(true);
    const id = `vault_${Date.now()}`;
    const path = `users/${uid}/vaults/${id}`;
    try {
      await setDoc(doc(db, 'users', uid, 'vaults', id), {
        uid,
        ...goalPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSaving(false);
    }
  };

  const icons = [
    { key: 'plane', label: 'Travel', Icon: Plane },
    { key: 'shield', label: 'Reserve', Icon: ShieldCheck },
    { key: 'laptop', label: 'Tech', Icon: Laptop },
    { key: 'trending', label: 'Invest', Icon: TrendingUp },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-[#0E1A1C] border border-white/10 rounded-t-3xl sm:rounded-3xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-white">Create Dedicated Goal</h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Goal Name</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.VAULT_TITLE_MAX}
              placeholder="e.g. Kyoto Autumn Sabbatical"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#071112] border border-white/10 focus:border-[#22D392] outline-none text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Target ({currency})</label>
              <input
                type="number"
                min="1"
                required
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#071112] border border-white/10 focus:border-[#22D392] outline-none font-mono text-sm text-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Starting Deposit</label>
              <input
                type="number"
                min="0"
                required
                value={initialAmount}
                onChange={(e) => setInitialAmount(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#071112] border border-white/10 focus:border-[#22D392] outline-none font-mono text-sm text-white tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Monthly Auto-Save</label>
              <input
                type="number"
                min="0"
                value={autoSaveMonthly}
                onChange={(e) => setAutoSaveMonthly(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#071112] border border-white/10 focus:border-[#22D392] outline-none font-mono text-sm text-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Target Note</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.VAULT_SUBTITLE_MAX}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#071112] border border-white/10 focus:border-[#22D392] outline-none text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-2">Vault Icon</label>
            <div className="grid grid-cols-4 gap-2">
              {icons.map(({ key, label, Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setIconKey(key)}
                  className={`min-h-[48px] rounded-xl border flex flex-col items-center justify-center gap-1 text-xs transition-colors cursor-pointer ${
                    iconKey === key
                      ? 'bg-[#22D392]/15 border-[#22D392] text-[#22D392]'
                      : 'bg-[#071112] border-white/10 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-2xl bg-[#22D392] hover:bg-[#1EC085] disabled:opacity-50 text-[#051B14] font-display font-bold text-sm cursor-pointer"
          >
            {saving ? 'Creating Vault...' : 'Create Target Vault'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function AdjustBudgetModal({
  uid,
  monthlyCap,
  budgets,
  isDemo,
  onDemoSaveBudgets,
  onClose,
}: {
  uid: string;
  monthlyCap: number;
  budgets: CategoryBudget[];
  isDemo?: boolean;
  onDemoSaveBudgets?: (cap: number, nextLimits: Record<string, number>) => void;
  onClose: () => void;
}) {
  const [capValue, setCapValue] = useState(String(monthlyCap));
  const [limits, setLimits] = useState<Record<string, string>>(() =>
    Object.fromEntries(budgets.map((b) => [b.id, String(b.limitAmount)]))
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedCap = Math.max(100, Number(capValue) || monthlyCap);
    if (isDemo && onDemoSaveBudgets) {
      const parsedLimits = Object.fromEntries(
        budgets.map((b) => [b.id, Math.max(1, Number(limits[b.id]) || b.limitAmount)])
      );
      onDemoSaveBudgets(parsedCap, parsedLimits);
      onClose();
      return;
    }
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', uid), {
        monthlyBudgetCap: parsedCap,
        updatedAt: serverTimestamp(),
      });

      for (const b of budgets) {
        const nextLimit = Math.max(1, Number(limits[b.id]) || b.limitAmount);
        if (nextLimit !== b.limitAmount) {
          await updateDoc(doc(db, 'users', uid, 'budgets', b.id), {
            limitAmount: nextLimit,
            updatedAt: serverTimestamp(),
          });
        }
      }
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/budgets`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-[#0E1A1C] border border-white/10 rounded-t-3xl sm:rounded-3xl p-6 space-y-5 shadow-2xl max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-white">Adjust Monthly Caps</h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#132225] border border-white/5 space-y-2">
            <label className="block text-xs font-semibold text-[#22D392]">
              Monthly Budget Cap (USD)
            </label>
            <input
              type="number"
              min="100"
              required
              value={capValue}
              onChange={(e) => setCapValue(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#071112] border border-white/10 focus:border-[#22D392] outline-none font-mono text-lg font-bold text-white tabular-nums"
            />
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-slate-400">Category Limits</p>
            {budgets.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#071112] border border-white/5"
              >
                <span className="text-sm text-slate-200 truncate">{b.name}</span>
                <input
                  type="number"
                  min="1"
                  value={limits[b.id] ?? String(b.limitAmount)}
                  onChange={(e) =>
                    setLimits((prev) => ({ ...prev, [b.id]: e.target.value }))
                  }
                  className="w-28 min-h-[38px] px-2.5 rounded-lg bg-[#0E1A1C] border border-white/10 focus:border-[#22D392] outline-none font-mono text-sm text-right text-white tabular-nums"
                />
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-2xl bg-[#22D392] hover:bg-[#1EC085] disabled:opacity-50 text-[#051B14] font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Saving Limits...' : 'Save Budget Limits'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
