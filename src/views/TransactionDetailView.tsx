import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  Share2,
  Trash2,
  CheckCircle2,
  Users,
  Plus,
  QrCode,
  Link2,
  Receipt,
  Sparkles,
  Briefcase,
  Tag,
  Download,
  X,
  Send,
  Utensils,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { CategoryIcon } from '../components/CategoryIcon';
import {
  formatCurrency,
  formatFullDateTime,
  getCategoryAccent,
} from '../lib/formatters';
import {
  FIELD_LIMITS,
  type CategoryBudget,
  type CurrencyCode,
  type FinanceTransaction,
  type ReceiptItem,
  type TransactionSplit,
} from '../types/finance';

interface TransactionDetailViewProps {
  uid: string;
  currency: CurrencyCode;
  transaction: FinanceTransaction;
  budgets: CategoryBudget[];
  transactions: FinanceTransaction[];
  isDemo?: boolean;
  demoSplits?: TransactionSplit[];
  demoReceiptItems?: ReceiptItem[];
  onDemoUpdateTransaction?: (txId: string, patch: Partial<FinanceTransaction>) => void;
  onDemoSetSplits?: (txId: string, nextSplits: TransactionSplit[]) => void;
  onDemoDeleteTransaction?: (txId: string) => void;
  onBack: () => void;
}

export function TransactionDetailView({
  uid,
  currency,
  transaction,
  budgets,
  transactions,
  isDemo,
  demoSplits,
  demoReceiptItems,
  onDemoUpdateTransaction,
  onDemoSetSplits,
  onDemoDeleteTransaction,
  onBack,
}: TransactionDetailViewProps) {
  const [splits, setSplits] = useState<TransactionSplit[]>(demoSplits ?? []);
  const [receiptItems, setReceiptItems] = useState<ReceiptItem[]>(demoReceiptItems ?? []);
  const [showAddSplitter, setShowAddSplitter] = useState(false);
  const [newSplitterName, setNewSplitterName] = useState('');
  const [showQrModal, setShowQrModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [editingMemo, setEditingMemo] = useState(false);
  const [memoDraft, setMemoDraft] = useState(transaction.memo || '');
  const [newTag, setNewTag] = useState('');
  const [showTagInput, setShowTagInput] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setMemoDraft(transaction.memo || '');
  }, [transaction.id, transaction.memo]);

  useEffect(() => {
    if (isDemo) {
      setSplits(demoSplits ?? []);
      setReceiptItems(demoReceiptItems ?? []);
      return;
    }
    const splitsPath = `users/${uid}/transactions/${transaction.id}/splits`;
    const unsubSplits = onSnapshot(
      query(
        collection(db, 'users', uid, 'transactions', transaction.id, 'splits'),
        where('uid', '==', uid)
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TransactionSplit, 'id'>),
        }));
        list.sort((a, b) => (a.role === 'cardholder' ? -1 : b.role === 'cardholder' ? 1 : 0));
        setSplits(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, splitsPath)
    );

    const itemsPath = `users/${uid}/transactions/${transaction.id}/receiptItems`;
    const unsubItems = onSnapshot(
      query(
        collection(db, 'users', uid, 'transactions', transaction.id, 'receiptItems'),
        where('uid', '==', uid)
      ),
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ReceiptItem, 'id'>),
        }));
        setReceiptItems(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, itemsPath)
    );

    return () => {
      unsubSplits();
      unsubItems();
    };
  }, [uid, transaction.id, isDemo, demoSplits, demoReceiptItems]);

  const showToastMsg = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const accent = getCategoryAccent(transaction.category);
  const isIncome = transaction.type === 'income';

  const totalCharged = transaction.amount;
  const accountedAmount = splits
    .filter((s) => s.status === 'paid' || s.status === 'settled')
    .reduce((sum, s) => sum + s.shareAmount, 0);
  const accountedPct =
    totalCharged > 0 ? Math.min(100, Math.round((accountedAmount / totalCharged) * 100)) : 0;

  const matchingBudget =
    budgets.find((b) => b.categoryKey === transaction.category) || budgets[0];
  const budgetSpent = matchingBudget
    ? transactions
        .filter((t) => t.type === 'expense' && t.category === matchingBudget.categoryKey)
        .reduce((sum, t) => sum + t.netAmount, 0)
    : 0;
  const budgetPct = matchingBudget
    ? Math.min(100, Math.round((budgetSpent / matchingBudget.limitAmount) * 100))
    : 0;

  const handleToggleSplitMode = async (mode: 'equal' | 'itemized') => {
    if (isDemo && onDemoUpdateTransaction) {
      onDemoUpdateTransaction(transaction.id, { splitMode: mode });
      return;
    }
    const path = `users/${uid}/transactions/${transaction.id}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'transactions', transaction.id), {
        splitMode: mode,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleAddSplitter = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSplitterName.trim().slice(0, FIELD_LIMITS.SPLIT_NAME_MAX);
    if (!trimmed) return;

    const currentSplits = [...splits];
    const nextCount = currentSplits.length === 0 ? 2 : currentSplits.length + 1;
    const equalShare = Number((transaction.amount / nextCount).toFixed(2));

    if (isDemo && onDemoSetSplits && onDemoUpdateTransaction) {
      const updatedBase: TransactionSplit[] =
        currentSplits.length === 0
          ? [
              {
                id: 'split_self',
                uid,
                name: 'Alex (You)',
                role: 'cardholder',
                shareAmount: equalShare,
                status: 'paid',
                statusNote: `Paid ${formatCurrency(transaction.amount, currency)} upfront`,
              },
            ]
          : currentSplits.map((sp) => ({ ...sp, shareAmount: equalShare }));

      const nextSplits: TransactionSplit[] = [
        ...updatedBase,
        {
          id: `split_${Date.now()}`,
          uid,
          name: trimmed,
          role: 'splitter',
          shareAmount: equalShare,
          status: 'pending',
          statusNote: 'Pending request',
        },
      ];
      onDemoSetSplits(transaction.id, nextSplits);
      onDemoUpdateTransaction(transaction.id, {
        splitEnabled: true,
        splitMode: 'equal',
        netAmount: equalShare,
      });
      setNewSplitterName('');
      setShowAddSplitter(false);
      showToastMsg(`Split updated to ${formatCurrency(equalShare, currency)} each`);
      return;
    }

    // If no cardholder row exists yet, create it first
    const now = serverTimestamp();

    try {
      if (currentSplits.length === 0) {
        await setDoc(
          doc(db, 'users', uid, 'transactions', transaction.id, 'splits', 'split_self'),
          {
            uid,
            name: 'You (Cardholder)',
            role: 'cardholder',
            shareAmount: equalShare,
            status: 'paid',
            statusNote: `Paid ${formatCurrency(transaction.amount, currency)} upfront`,
            createdAt: now,
            updatedAt: now,
          }
        );
      } else {
        for (const sp of currentSplits) {
          await updateDoc(
            doc(db, 'users', uid, 'transactions', transaction.id, 'splits', sp.id),
            {
              shareAmount: equalShare,
              updatedAt: now,
            }
          );
        }
      }

      const spId = `split_${Date.now()}`;
      await setDoc(
        doc(db, 'users', uid, 'transactions', transaction.id, 'splits', spId),
        {
          uid,
          name: trimmed,
          role: 'splitter',
          shareAmount: equalShare,
          status: 'pending',
          statusNote: 'Pending request',
          createdAt: now,
          updatedAt: now,
        }
      );

      await updateDoc(doc(db, 'users', uid, 'transactions', transaction.id), {
        splitEnabled: true,
        splitMode: 'equal',
        netAmount: equalShare,
        updatedAt: now,
      });

      setNewSplitterName('');
      setShowAddSplitter(false);
      showToastMsg(`Split updated to ${formatCurrency(equalShare, currency)} each`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/transactions/${transaction.id}/splits`);
    }
  };

  const handleSettleOrRemind = async (sp: TransactionSplit) => {
    if (sp.status !== 'pending') return;
    if (isDemo && onDemoSetSplits) {
      onDemoSetSplits(
        transaction.id,
        splits.map((s) =>
          s.id === sp.id ? { ...s, status: 'settled', statusNote: 'Settled via FinTrack' } : s
        )
      );
      showToastMsg(`Marked ${sp.name} as settled`);
      return;
    }
    const path = `users/${uid}/transactions/${transaction.id}/splits/${sp.id}`;
    try {
      await updateDoc(
        doc(db, 'users', uid, 'transactions', transaction.id, 'splits', sp.id),
        {
          status: 'settled',
          statusNote: 'Settled via FinTrack',
          updatedAt: serverTimestamp(),
        }
      );
      showToastMsg(`Marked ${sp.name} as settled`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleSaveMemo = async () => {
    const nextMemo = memoDraft.trim().slice(0, FIELD_LIMITS.MEMO_MAX);
    if (isDemo && onDemoUpdateTransaction) {
      onDemoUpdateTransaction(transaction.id, { memo: nextMemo });
      setEditingMemo(false);
      showToastMsg('Memo saved');
      return;
    }
    const path = `users/${uid}/transactions/${transaction.id}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'transactions', transaction.id), {
        tags: transaction.tags,
        memo: nextMemo,
        updatedAt: serverTimestamp(),
      });
      setEditingMemo(false);
      showToastMsg('Memo saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTag
      .trim()
      .replace(/^#/, '')
      .toLowerCase()
      .slice(0, FIELD_LIMITS.TAG_MAX_LEN);
    if (!cleaned || transaction.tags.length >= FIELD_LIMITS.TAGS_MAX_COUNT) return;
    if (transaction.tags.includes(cleaned)) {
      setNewTag('');
      setShowTagInput(false);
      return;
    }
    const nextTags = [...transaction.tags, cleaned];
    if (isDemo && onDemoUpdateTransaction) {
      onDemoUpdateTransaction(transaction.id, { tags: nextTags });
      setNewTag('');
      setShowTagInput(false);
      return;
    }
    const path = `users/${uid}/transactions/${transaction.id}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'transactions', transaction.id), {
        tags: nextTags,
        memo: memoDraft,
        updatedAt: serverTimestamp(),
      });
      setNewTag('');
      setShowTagInput(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleCopySplitLink = async () => {
    const shareText = `FinTrack Split · ${transaction.merchant} (${formatCurrency(
      transaction.amount,
      currency
    )}) · ${window.location.href}`;
    try {
      await navigator.clipboard.writeText(shareText);
      showToastMsg('Split summary link copied to clipboard');
    } catch {
      showToastMsg('Split link ready to share');
    }
  };

  const handleDeleteTransaction = async () => {
    if (isDemo && onDemoDeleteTransaction) {
      onDemoDeleteTransaction(transaction.id);
      onBack();
      return;
    }
    const path = `users/${uid}/transactions/${transaction.id}`;
    try {
      for (const sp of splits) {
        await deleteDoc(doc(db, 'users', uid, 'transactions', transaction.id, 'splits', sp.id));
      }
      for (const item of receiptItems) {
        await deleteDoc(
          doc(db, 'users', uid, 'transactions', transaction.id, 'receiptItems', item.id)
        );
      }
      await deleteDoc(doc(db, 'users', uid, 'transactions', transaction.id));
      onBack();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#0E1A1C] border border-white/10 hover:border-white/20 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
            aria-label="Back to ledger"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <p className="text-xs text-[#22D392] font-semibold truncate">
              ACTIVITY LEDGER · {transaction.category.toUpperCase()}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
              Transaction Detail
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopySplitLink}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#0E1A1C] border border-white/10 hover:border-white/20 flex items-center justify-center text-slate-200 cursor-pointer"
            aria-label="Share transaction"
          >
            <Share2 className="w-4 h-4" />
          </button>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#0E1A1C] border border-white/10 hover:border-rose-500/40 flex items-center justify-center text-slate-300 hover:text-rose-400 cursor-pointer"
              aria-label="Delete transaction"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          ) : (
            <div className="flex items-center gap-1.5 bg-rose-500/15 border border-rose-500/30 rounded-xl px-2 py-1">
              <button
                type="button"
                onClick={handleDeleteTransaction}
                className="px-2.5 py-1.5 text-xs font-bold text-rose-300 hover:text-white cursor-pointer"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2 py-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {toast && (
        <div className="bg-[#132B27] border border-[#22D392]/40 text-[#22D392] text-xs font-semibold px-4 py-3 rounded-2xl">
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column */}
        <div className="lg:col-span-6 space-y-5">
          {/* Hero Transaction Summary */}
          <section className="bg-gradient-to-br from-[#0F2123] via-[#0E1A1C] to-[#0B1517] border border-white/[0.08] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <span
                className={`w-12 h-12 rounded-2xl ${accent.bg} ${accent.text} flex items-center justify-center shrink-0`}
              >
                <CategoryIcon category={transaction.category} className="w-6 h-6" />
              </span>
              <div className="text-right">
                <p
                  className={`font-display text-3xl font-bold font-mono tabular-nums ${
                    isIncome ? 'text-[#22D392]' : 'text-rose-400'
                  }`}
                >
                  {formatCurrency(isIncome ? transaction.amount : -transaction.amount, currency, {
                    showSign: isIncome,
                  })}
                </p>
                <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                  Total Charged ·{' '}
                  <span className="text-[#22D392] font-semibold">
                    Net: {formatCurrency(transaction.netAmount, currency)}
                  </span>
                </p>
              </div>
            </div>

            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {transaction.merchant}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {formatFullDateTime(transaction.dateIso)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 pt-1 border-t border-white/5">
              <span className="inline-flex items-center gap-1.5 text-[#22D392] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {transaction.status === 'cleared' ? 'Cleared' : 'Pending'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{transaction.accountLabel}</span>
            </div>
          </section>

          {/* Split with Friends */}
          <section className="bg-[#0E1A1C] border border-white/[0.08] rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#22D392]/15 text-[#22D392] flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Split with Friends
                  </h3>
                  <p className="text-xs text-slate-400">
                    {splits.length > 0 ? `${splits.length} people included` : 'Not split yet'}
                  </p>
                </div>
              </div>
              {splits.length > 0 && (
                <span className="text-xs font-semibold text-[#22D392]">
                  {transaction.splitMode === 'equal' ? 'Equal Split Active' : 'Itemized Split'}
                </span>
              )}
            </div>

            {splits.length > 0 && (
              <>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#071112] border border-white/5 rounded-2xl">
                  <button
                    type="button"
                    onClick={() => handleToggleSplitMode('equal')}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      transaction.splitMode === 'equal'
                        ? 'bg-[#132225] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Equal ({formatCurrency(transaction.amount / splits.length, currency)} ea)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleSplitMode('itemized')}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      transaction.splitMode === 'itemized'
                        ? 'bg-[#132225] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Itemized Split
                  </button>
                </div>

                <div className="bg-[#132225] rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Collection Progress</span>
                    <span className="text-[#22D392] font-mono font-semibold tabular-nums">
                      {formatCurrency(accountedAmount, currency)} of{' '}
                      {formatCurrency(totalCharged, currency)} ({accountedPct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#22D392]"
                      style={{ width: `${accountedPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>You paid total upfront</span>
                    <span className="font-mono text-[#22D392] font-semibold tabular-nums">
                      Your net cost: {formatCurrency(transaction.netAmount, currency)}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {splits.map((sp) => (
                    <div
                      key={sp.id}
                      className="bg-[#0B1618] border border-white/[0.05] rounded-2xl px-3.5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-[#193033] text-[#22D392] font-display font-bold text-xs flex items-center justify-center shrink-0">
                          {sp.name
                            .split(' ')
                            .map((n) => n[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{sp.name}</p>
                          <p
                            className={`text-xs truncate ${
                              sp.status === 'pending'
                                ? 'text-rose-400'
                                : sp.status === 'settled'
                                ? 'text-[#22D392]'
                                : 'text-slate-400'
                            }`}
                          >
                            {sp.statusNote}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right font-mono tabular-nums">
                          <p
                            className={`text-sm font-bold ${
                              sp.status === 'pending'
                                ? 'text-rose-400'
                                : 'text-[#22D392]'
                            }`}
                          >
                            {sp.status === 'settled' ? '+' : ''}
                            {formatCurrency(sp.shareAmount, currency)}
                          </p>
                          <p className="text-[11px] text-slate-400 capitalize">
                            {sp.status === 'paid' ? 'Your Share' : sp.status}
                          </p>
                        </div>

                        {sp.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleSettleOrRemind(sp)}
                            className="min-h-[34px] px-3 rounded-xl bg-rose-500/15 hover:bg-[#22D392]/20 text-rose-300 hover:text-[#22D392] text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Mark Paid
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {showAddSplitter ? (
              <form onSubmit={handleAddSplitter} className="flex gap-2">
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.SPLIT_NAME_MAX}
                  value={newSplitterName}
                  onChange={(e) => setNewSplitterName(e.target.value)}
                  placeholder="Friend's name..."
                  className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#071112] border border-white/10 focus:border-[#22D392] outline-none text-sm text-white"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-xl bg-[#22D392] text-[#051B14] font-bold text-xs cursor-pointer"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddSplitter(false)}
                  className="min-h-[42px] px-3 rounded-xl bg-white/5 text-slate-300 text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddSplitter(true)}
                  className="min-h-[44px] rounded-2xl bg-[#132225] hover:bg-[#192D30] border border-white/10 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Splitter</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopySplitLink}
                  className="min-h-[44px] rounded-2xl bg-[#22D392] hover:bg-[#1EC085] text-[#051B14] font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    Request{' '}
                    {formatCurrency(
                      splits.length > 0 ? transaction.amount / splits.length : transaction.amount / 2,
                      currency
                    )}
                  </span>
                </button>
              </div>
            )}

            <div className="flex items-center justify-center gap-6 pt-1 text-xs text-slate-400">
              <button
                type="button"
                onClick={handleCopySplitLink}
                className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Copy Split Link</span>
              </button>
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Show QR Code</span>
              </button>
            </div>
          </section>
        </div>

        {/* Right Column: Itemized Receipt + Budget Impact + Rewards/Tax + Memo */}
        <div className="lg:col-span-6 space-y-5">
          {/* Itemized Receipt */}
          <section className="bg-[#0E1A1C] border border-white/[0.08] rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#22D392]/15 text-[#22D392] flex items-center justify-center">
                  <Receipt className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Itemized Receipt
                  </h3>
                  <p className="text-xs text-slate-400">
                    {receiptItems.length > 0
                      ? `${receiptItems.length} items scanned`
                      : 'No receipt line items attached'}
                  </p>
                </div>
              </div>
              {transaction.receiptConfidence && (
                <span className="text-xs font-semibold text-[#22D392]">
                  Vision OCR · {transaction.receiptConfidence}%
                </span>
              )}
            </div>

            {transaction.receiptImageUrl && (
              <div className="bg-[#132225] rounded-2xl p-3 flex items-center gap-3.5">
                <img
                  src={transaction.receiptImageUrl}
                  alt="Scanned receipt preview"
                  referrerPolicy="no-referrer"
                  className="w-14 h-16 rounded-xl object-cover border border-white/10 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-mono font-semibold text-white truncate">
                    {transaction.receiptFilename || 'scanned_receipt.jpg'}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    High Confidence {transaction.receiptConfidence ?? 98}%
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowReceiptModal(true)}
                    className="text-xs font-semibold text-[#22D392] hover:underline mt-1 cursor-pointer"
                  >
                    View original scan →
                  </button>
                </div>
              </div>
            )}

            {receiptItems.length > 0 && (
              <div className="space-y-2.5">
                {receiptItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 text-sm py-1"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-white/5 font-mono text-xs text-slate-400 shrink-0">
                        {item.quantity}x
                      </span>
                      <span className="text-slate-200 truncate">{item.name}</span>
                    </div>
                    <span className="font-mono text-sm font-medium text-white tabular-nums shrink-0">
                      {formatCurrency(item.price, currency)}
                    </span>
                  </div>
                ))}

                <div className="border-t border-white/10 pt-3 space-y-1.5 text-xs font-mono tabular-nums">
                  <div className="flex justify-between text-slate-400">
                    <span>Subtotal</span>
                    <span>
                      {formatCurrency(
                        transaction.receiptSubtotal ?? transaction.amount * 0.82,
                        currency
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Tax</span>
                    <span>{formatCurrency(transaction.receiptTax ?? 0, currency)}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Gratuity / Tip</span>
                    <span>{formatCurrency(transaction.receiptTip ?? 0, currency)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold pt-1.5 text-white">
                    <span>Total Billed</span>
                    <span className="text-rose-400">
                      {formatCurrency(-transaction.amount, currency)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Budget Impact */}
          {matchingBudget && (
            <section className="bg-[#0E1A1C] border border-white/[0.08] rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl bg-[#22D392]/15 text-[#22D392] flex items-center justify-center">
                    <Utensils className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-bold text-white">
                      {matchingBudget.name}
                    </h3>
                    <p className="text-xs text-slate-400 font-mono tabular-nums">
                      Monthly Allocation: {formatCurrency(matchingBudget.limitAmount, currency)}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono font-semibold text-[#22D392]">
                  {budgetPct}% Used
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#22D392]"
                  style={{ width: `${budgetPct}%` }}
                />
              </div>

              <div className="flex justify-between text-xs">
                <span className="text-slate-400 font-mono tabular-nums">
                  {formatCurrency(budgetSpent, currency)} spent of{' '}
                  {formatCurrency(matchingBudget.limitAmount, currency)}
                </span>
                <span className="text-[#22D392] font-semibold">
                  {budgetPct < 85 ? 'Safe Pace' : 'Approaching Cap'}
                </span>
              </div>

              {transaction.splitEnabled && (
                <p className="text-xs text-slate-400 bg-[#132225] rounded-xl p-3">
                  Smart Note: Your personal split impact is only{' '}
                  <span className="text-[#22D392] font-mono font-semibold">
                    {formatCurrency(transaction.netAmount, currency)}
                  </span>{' '}
                  rather than the full {formatCurrency(transaction.amount, currency)} swipe.
                </p>
              )}
            </section>
          )}

          {/* Rewards & Tax Status */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#0E1A1C] border border-white/[0.08] rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>REWARDS</span>
                <Sparkles className="w-3.5 h-3.5 text-[#22D392]" />
              </div>
              <p className="font-mono text-xl font-bold text-[#22D392] tabular-nums">
                +{transaction.rewardsPoints}
              </p>
              <p className="text-xs text-slate-400">Points earned</p>
            </div>

            <div className="bg-[#0E1A1C] border border-white/[0.08] rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>TAX STATUS</span>
                <Briefcase className="w-3.5 h-3.5 text-slate-300" />
              </div>
              <p className="font-display text-sm font-bold text-white">
                {transaction.taxDeductibleNote || 'Personal Expense'}
              </p>
              <p className="text-xs text-[#22D392]">Tracked in Ledger</p>
            </div>
          </div>

          {/* Tags & Memo */}
          <section className="bg-[#0E1A1C] border border-white/[0.08] rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
                <Tag className="w-4 h-4 text-[#22D392]" />
                <span>Transaction Tags &amp; Memo</span>
              </div>
              <button
                type="button"
                onClick={() => (editingMemo ? handleSaveMemo() : setEditingMemo(true))}
                className="text-xs font-semibold text-[#22D392] hover:underline cursor-pointer"
              >
                {editingMemo ? 'Save Memo' : 'Edit'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {transaction.tags.map((tag) => (
                <span key={tag} className="text-slate-300 font-mono">
                  #{tag}
                </span>
              ))}
              {showTagInput ? (
                <form onSubmit={handleAddTag} className="inline-flex items-center gap-1.5">
                  <input
                    type="text"
                    autoFocus
                    maxLength={FIELD_LIMITS.TAG_MAX_LEN}
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    placeholder="tag"
                    className="w-24 px-2 py-1 rounded-lg bg-[#071112] border border-white/15 text-xs text-white outline-none"
                  />
                  <button type="submit" className="text-[#22D392] font-semibold cursor-pointer">
                    Add
                  </button>
                </form>
              ) : (
                transaction.tags.length < FIELD_LIMITS.TAGS_MAX_COUNT && (
                  <button
                    type="button"
                    onClick={() => setShowTagInput(true)}
                    className="text-[#22D392] font-semibold hover:underline cursor-pointer"
                  >
                    + Tag
                  </button>
                )
              )}
            </div>

            {editingMemo ? (
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.MEMO_MAX}
                value={memoDraft}
                onChange={(e) => setMemoDraft(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#071112] border border-white/10 focus:border-[#22D392] outline-none text-sm text-slate-200"
              />
            ) : (
              <p className="text-sm text-slate-300 bg-[#132225] rounded-2xl p-3.5 italic">
                &ldquo;{transaction.memo || 'No memo added yet.'}&rdquo;
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] rounded-2xl bg-[#132225] hover:bg-[#192D30] border border-white/10 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export Receipt</span>
              </button>
              <button
                type="button"
                onClick={handleCopySplitLink}
                className="min-h-[44px] rounded-2xl bg-[#22D392] hover:bg-[#1EC085] text-[#051B14] font-display font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>Share Split Link</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* QR Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-xs w-full bg-[#0E1A1C] border border-white/10 rounded-3xl p-6 text-center space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">Split QR Code</h3>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/5 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-white p-4 rounded-2xl inline-block">
              <svg viewBox="0 0 21 21" className="w-40 h-40">
                {[0, 1, 2, 3, 4, 5, 6].map((r) =>
                  [0, 1, 2, 3, 4, 5, 6].map((c) => {
                    const isCorner =
                      r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
                    return isCorner ? (
                      <rect key={`tl-${r}-${c}`} x={c} y={r} width="1" height="1" fill="#071112" />
                    ) : null;
                  })
                )}
                {[0, 1, 2, 3, 4, 5, 6].map((r) =>
                  [14, 15, 16, 17, 18, 19, 20].map((c) => {
                    const isCorner =
                      r === 0 || r === 6 || c === 14 || c === 20 || (r >= 2 && r <= 4 && c >= 16 && c <= 18);
                    return isCorner ? (
                      <rect key={`tr-${r}-${c}`} x={c} y={r} width="1" height="1" fill="#071112" />
                    ) : null;
                  })
                )}
                {[14, 15, 16, 17, 18, 19, 20].map((r) =>
                  [0, 1, 2, 3, 4, 5, 6].map((c) => {
                    const isCorner =
                      r === 14 || r === 20 || c === 0 || c === 6 || (r >= 16 && r <= 18 && c >= 2 && c <= 4);
                    return isCorner ? (
                      <rect key={`bl-${r}-${c}`} x={c} y={r} width="1" height="1" fill="#071112" />
                    ) : null;
                  })
                )}
                {Array.from({ length: 11 }).map((_, i) =>
                  Array.from({ length: 11 }).map((__, j) => {
                    const seed = (transaction.id.charCodeAt(i % transaction.id.length) + i * 7 + j * 13) % 3;
                    return seed === 0 ? (
                      <rect
                        key={`d-${i}-${j}`}
                        x={5 + j}
                        y={5 + i}
                        width="1"
                        height="1"
                        fill="#071112"
                      />
                    ) : null;
                  })
                )}
              </svg>
            </div>
            <p className="text-xs text-slate-400">
              Friends can scan to settle their share of{' '}
              <strong className="text-white">{transaction.merchant}</strong>
            </p>
          </div>
        </div>
      )}

      {/* Original Receipt Preview Modal */}
      {showReceiptModal && transaction.receiptImageUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#0E1A1C] border border-white/10 rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-slate-300">
                {transaction.receiptFilename || 'receipt_scan.jpg'}
              </span>
              <button
                type="button"
                onClick={() => setShowReceiptModal(false)}
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/5 flex items-center justify-center text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={transaction.receiptImageUrl}
              alt="Full scanned receipt"
              referrerPolicy="no-referrer"
              className="w-full max-h-[70vh] object-contain rounded-2xl bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}
