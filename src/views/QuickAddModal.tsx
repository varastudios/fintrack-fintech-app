import React, { useRef, useState } from 'react';
import {
  X,
  ScanLine,
  Camera,
  CheckCircle2,
  Store,
  RefreshCw,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { CategoryIcon } from '../components/CategoryIcon';
import { formatCurrency } from '../lib/formatters';
import {
  FIELD_LIMITS,
  TRANSACTION_CATEGORIES,
  type CategoryBudget,
  type CurrencyCode,
  type FinanceAccount,
  type FinanceTransaction,
  type ReceiptItem,
  type ScannedReceiptResult,
  type TransactionCategory,
  type TransactionType,
  type UserProfile,
} from '../types/finance';

interface QuickAddModalProps {
  uid: string;
  profile: UserProfile;
  accounts: FinanceAccount[];
  budgets: CategoryBudget[];
  initialType?: TransactionType;
  isDemo?: boolean;
  onDemoSave?: (tx: FinanceTransaction, items?: ReceiptItem[]) => void;
  onClose: () => void;
}

export function QuickAddModal({
  uid,
  profile,
  accounts,
  budgets,
  initialType = 'expense',
  isDemo,
  onDemoSave,
  onClose,
}: QuickAddModalProps) {
  const [txType, setTxType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState('42.50');
  const [category, setCategory] = useState<TransactionCategory>('Dining');
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [merchant, setMerchant] = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.id || 'acc_chase_sapphire');
  const [dateTimeStr, setDateTimeStr] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  });
  const [repeatCycle, setRepeatCycle] = useState<'none' | 'monthly'>('none');
  const [tags, setTags] = useState<string[]>(['lunch']);
  const [tagDraft, setTagDraft] = useState('');
  const [showTagAdd, setShowTagAdd] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scannedData, setScannedData] = useState<ScannedReceiptResult | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currency: CurrencyCode = profile.currency || 'USD';
  const primaryCategories: TransactionCategory[] = [
    'Dining',
    'Shopping',
    'Groceries',
    'Transit',
    'Fun',
    'Bills',
    'Salary',
    'Invest',
  ];
  const visibleCategories = showAllCategories
    ? [...TRANSACTION_CATEGORIES]
    : primaryCategories;

  const matchingBudget = budgets.find((b) => b.categoryKey === category);
  const selectedAccount = accounts.find((a) => a.id === accountId) || accounts[0];

  const runVisionOcr = async (base64Data: string, mimeType: string) => {
    setScanning(true);
    setScanError(null);
    try {
      const res = await fetch('/api/ai/scan-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64Data, mimeType }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Receipt scan failed.');
      }

      const result = data as ScannedReceiptResult;
      setScannedData(result);
      if (result.merchant) setMerchant(result.merchant.slice(0, FIELD_LIMITS.MERCHANT_MAX));
      if (typeof result.total === 'number' && result.total > 0) {
        setAmount(result.total.toFixed(2));
      }
      if (
        result.category &&
        TRANSACTION_CATEGORIES.includes(result.category as TransactionCategory)
      ) {
        setCategory(result.category as TransactionCategory);
      }
      if (Array.isArray(result.suggestedTags) && result.suggestedTags.length > 0) {
        setTags(
          result.suggestedTags
            .slice(0, 4)
            .map((t) => t.replace(/^#/, '').toLowerCase().slice(0, FIELD_LIMITS.TAG_MAX_LEN))
        );
      }
      setTxType('expense');
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Unable to scan receipt.');
    } finally {
      setScanning(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void runVisionOcr(reader.result, file.type || 'image/jpeg');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleScanSampleReceipt = async () => {
    setScanning(true);
    setScanError(null);
    try {
      const imgRes = await fetch('/src/assets/images/sample_coffee_receipt_1795963902397.jpg');
      const blob = await imgRes.blob();
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          void runVisionOcr(reader.result, 'image/jpeg');
        }
      };
      reader.readAsDataURL(blob);
    } catch {
      setScanning(false);
      setScanError('Could not load sample receipt image.');
    }
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tagDraft
      .trim()
      .replace(/^#/, '')
      .toLowerCase()
      .slice(0, FIELD_LIMITS.TAG_MAX_LEN);
    if (cleaned && tags.length < FIELD_LIMITS.TAGS_MAX_COUNT && !tags.includes(cleaned)) {
      setTags([...tags, cleaned]);
    }
    setTagDraft('');
    setShowTagAdd(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Math.max(0.01, Number(amount) || 0);
    const finalMerchant = (merchant.trim() || category).slice(0, FIELD_LIMITS.MERCHANT_MAX);
    setSaving(true);

    const txId = `tx_${Date.now()}`;
    const now = serverTimestamp();
    const dateIso = dateTimeStr ? new Date(dateTimeStr).toISOString() : new Date().toISOString();
    const accLabel = selectedAccount
      ? `${selectedAccount.name} (••${selectedAccount.last4})`
      : 'Chase Sapphire (••4821)';
    const rewardsPoints =
      txType === 'expense' && selectedAccount
        ? Math.round(numericAmount * (selectedAccount.rewardsRate || 1))
        : 0;

    if (isDemo && onDemoSave) {
      const demoTx: FinanceTransaction = {
        id: txId,
        uid,
        type: txType,
        amount: Number(numericAmount.toFixed(2)),
        netAmount: Number(numericAmount.toFixed(2)),
        merchant: finalMerchant,
        description: scannedData
          ? `Vision OCR · ${scannedData.items?.length || 0} items`
          : `${category} ${txType}`,
        category,
        accountId: selectedAccount?.id || 'acc_chase_sapphire',
        accountLabel: accLabel.slice(0, 80),
        dateIso,
        status: 'cleared',
        repeatCycle,
        tags: tags.slice(0, FIELD_LIMITS.TAGS_MAX_COUNT),
        memo: scannedData ? `Auto-extracted via Vision OCR (${scannedData.confidence}% confidence)` : '',
        rewardsPoints,
        taxDeductibleNote: category === 'Technology' || category === 'Bills' ? 'Business Eligible' : '',
        splitEnabled: false,
        splitMode: 'equal',
        ...(scannedData
          ? {
              receiptConfidence: Math.min(100, Math.max(0, scannedData.confidence || 96)),
              receiptFilename: 'scanned_receipt.jpg',
              receiptImageUrl: '/src/assets/images/sample_coffee_receipt_1795963902397.jpg',
              receiptSubtotal: Math.max(0, Number(scannedData.subtotal || 0)),
              receiptTax: Math.max(0, Number(scannedData.tax || 0)),
              receiptTip: Math.max(0, Number(scannedData.tip || 0)),
            }
          : {}),
      };
      const demoItems: ReceiptItem[] | undefined = scannedData?.items?.length
        ? scannedData.items.slice(0, 20).map((item, idx) => ({
            id: `item_${idx + 1}`,
            uid,
            quantity: Math.max(1, Number(item.quantity) || 1),
            name: String(item.name || 'Item').slice(0, 120),
            price: Math.max(0, Number(item.price) || 0),
          }))
        : undefined;
      onDemoSave(demoTx, demoItems);
      setSaving(false);
      onClose();
      return;
    }

    const batch = writeBatch(db);
    const txRef = doc(db, 'users', uid, 'transactions', txId);

    const txPayload: Record<string, unknown> = {
      uid,
      type: txType,
      amount: Number(numericAmount.toFixed(2)),
      netAmount: Number(numericAmount.toFixed(2)),
      merchant: finalMerchant,
      description: scannedData
        ? `Vision OCR · ${scannedData.items?.length || 0} items`
        : `${category} ${txType}`,
      category,
      accountId: selectedAccount?.id || 'acc_chase_sapphire',
      accountLabel: accLabel.slice(0, 80),
      dateIso,
      status: 'cleared',
      repeatCycle,
      tags: tags.slice(0, FIELD_LIMITS.TAGS_MAX_COUNT),
      memo: scannedData ? `Auto-extracted via Vision OCR (${scannedData.confidence}% confidence)` : '',
      rewardsPoints,
      taxDeductibleNote: category === 'Technology' || category === 'Bills' ? 'Business Eligible' : '',
      splitEnabled: false,
      splitMode: 'equal',
      createdAt: now,
      updatedAt: now,
    };

    if (scannedData) {
      txPayload.receiptConfidence = Math.min(100, Math.max(0, scannedData.confidence || 96));
      txPayload.receiptFilename = 'scanned_receipt.jpg';
      txPayload.receiptImageUrl = '/src/assets/images/sample_coffee_receipt_1795963902397.jpg';
      txPayload.receiptSubtotal = Math.max(0, Number(scannedData.subtotal || 0));
      txPayload.receiptTax = Math.max(0, Number(scannedData.tax || 0));
      txPayload.receiptTip = Math.max(0, Number(scannedData.tip || 0));
    }

    batch.set(txRef, txPayload);

    if (scannedData?.items?.length) {
      scannedData.items.slice(0, 20).forEach((item, idx) => {
        const itemRef = doc(db, 'users', uid, 'transactions', txId, 'receiptItems', `item_${idx + 1}`);
        batch.set(itemRef, {
          uid,
          quantity: Math.max(1, Number(item.quantity) || 1),
          name: String(item.name || 'Item').slice(0, 120),
          price: Math.max(0, Number(item.price) || 0),
          createdAt: now,
          updatedAt: now,
        });
      });
    }

    try {
      await batch.commit();

      // Update Round-Up spare change if enabled
      if (txType === 'expense' && profile.roundUpEnabled) {
        const spare = Number((Math.ceil(numericAmount) - numericAmount).toFixed(2));
        if (spare > 0 && spare < 1) {
          await updateDoc(doc(db, 'users', uid), {
            autoSavedThisMonth: Number(((profile.autoSavedThisMonth || 0) + spare).toFixed(2)),
            updatedAt: serverTimestamp(),
          });
        }
      }
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/transactions/${txId}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-[#081214] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* Quick Tip Banner */}
        <div className="bg-[#0E1A1C] border border-white/[0.06] rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-slate-300">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-[#22D392] shrink-0" />
            <span className="truncate">Quick tip: Snap a receipt to auto-fill details!</span>
          </div>
          <button
            type="button"
            onClick={handleScanSampleReceipt}
            disabled={scanning}
            className="text-[#22D392] font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Try Sample
          </button>
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-slate-400">
              QUICK LEDGER
            </p>
            <h2 className="font-display text-2xl font-bold text-white">Add Entry</h2>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={scanning}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#0E1A1C] border border-[#22D392]/30 hover:bg-[#132225] text-xs font-semibold text-[#22D392] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {scanning ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ScanLine className="w-4 h-4" />
              )}
              <span>{scanning ? 'Scanning...' : 'Scan Bill'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
              aria-label="Close quick add"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {scanError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {scanError}
          </div>
        )}

        {scannedData && (
          <div className="p-3 rounded-xl bg-[#22D392]/10 border border-[#22D392]/30 text-xs text-[#22D392] flex items-center justify-between">
            <span>
              Vision OCR extracted {scannedData.items?.length || 0} items ({scannedData.confidence}% confidence)
            </span>
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          {/* Type Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#0E1A1C] border border-white/[0.06] rounded-2xl">
            {(['expense', 'income', 'transfer'] as TransactionType[]).map((t) => {
              const active = txType === t;
              const activeStyle =
                t === 'expense'
                  ? 'bg-rose-400 text-[#1F070C]'
                  : t === 'income'
                  ? 'bg-[#22D392] text-[#051B14]'
                  : 'bg-sky-400 text-slate-950';
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTxType(t)}
                  className={`min-h-[40px] rounded-xl text-xs font-bold capitalize transition-colors cursor-pointer ${
                    active ? activeStyle : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>

          {/* Amount Input Card */}
          <div className="bg-[#0E1A1C] border border-white/[0.08] rounded-3xl p-5 text-center space-y-2">
            <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
              {currency} ($)
            </span>
            <div className="flex items-center justify-center gap-2">
              <span
                className={`font-mono text-3xl font-bold ${
                  txType === 'expense'
                    ? 'text-rose-400'
                    : txType === 'income'
                    ? 'text-[#22D392]'
                    : 'text-sky-400'
                }`}
              >
                {txType === 'expense' ? '- $' : txType === 'income' ? '+ $' : '$'}
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-44 bg-transparent text-center font-mono text-4xl font-bold text-white outline-none tabular-nums"
              />
            </div>
            {matchingBudget && txType === 'expense' && (
              <p className="text-xs text-[#22D392]">
                {matchingBudget.name} Cap: {formatCurrency(matchingBudget.limitAmount, currency)}/mo
              </p>
            )}
          </div>

          {/* Category Grid */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">Category</span>
              <button
                type="button"
                onClick={() => setShowAllCategories((v) => !v)}
                className="text-xs font-semibold text-[#22D392] hover:underline cursor-pointer"
              >
                {showAllCategories ? 'Fewer Categories' : 'All Categories'}
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {visibleCategories.map((cat) => {
                const selected = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[72px] rounded-2xl border p-2 flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-rose-500/15 border-rose-400/50 text-white'
                        : 'bg-[#0E1A1C] border-white/[0.06] text-slate-400 hover:text-white'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        selected ? 'bg-rose-400 text-[#1F070C]' : 'bg-white/5 text-slate-300'
                      }`}
                    >
                      <CategoryIcon category={cat} className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-medium truncate max-w-full">{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Merchant / Description */}
          <div className="bg-[#0E1A1C] border border-white/[0.08] rounded-2xl p-4 space-y-2.5">
            <label className="block text-xs text-slate-400">Merchant / Description</label>
            <div className="flex items-center gap-2.5 bg-[#071112] border border-white/10 rounded-xl px-3">
              <Store className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.MERCHANT_MAX}
                placeholder="e.g. Blue Bottle Coffee"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                className="w-full min-h-[42px] bg-transparent text-sm text-white outline-none"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="text-slate-400">Recent:</span>
              {['Blue Bottle Coffee', 'Whole Foods', 'Uber'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMerchant(preset)}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Account & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-[#0E1A1C] border border-white/[0.08] rounded-2xl p-3.5 space-y-1.5">
              <label className="block text-xs text-slate-400">Account</label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full min-h-[38px] bg-[#071112] border border-white/10 rounded-xl px-2.5 text-xs text-white outline-none"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} (••{acc.last4})
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-[#0E1A1C] border border-white/[0.08] rounded-2xl p-3.5 space-y-1.5">
              <label className="block text-xs text-slate-400">Date &amp; Time</label>
              <input
                type="datetime-local"
                value={dateTimeStr}
                onChange={(e) => setDateTimeStr(e.target.value)}
                className="w-full min-h-[38px] bg-[#071112] border border-white/10 rounded-xl px-2.5 text-xs text-white outline-none"
              />
            </div>
          </div>

          {/* Repeat Transaction */}
          <div className="bg-[#0E1A1C] border border-white/[0.08] rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-[#22D392]/15 text-[#22D392] flex items-center justify-center shrink-0">
                <RefreshCw className="w-4 h-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">Repeat Transaction</p>
                <p className="text-xs text-slate-400">Schedule recurrent cycle</p>
              </div>
            </div>
            <div className="flex gap-1 p-1 bg-[#071112] rounded-xl">
              {(['none', 'monthly'] as const).map((cycle) => (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setRepeatCycle(cycle)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                    repeatCycle === cycle
                      ? 'bg-[#132225] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {cycle}
                </button>
              ))}
            </div>
          </div>

          {/* Tags & Paperwork */}
          <div className="bg-[#0E1A1C] border border-white/[0.08] rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">Tags &amp; Paperwork</span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-semibold text-[#22D392] inline-flex items-center gap-1 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Attach Receipt</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {tags.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTags(tags.filter((x) => x !== t))}
                  className="px-2.5 py-1 rounded-lg bg-[#071112] text-slate-300 font-mono hover:text-rose-300 cursor-pointer"
                  title="Remove tag"
                >
                  #{t} ×
                </button>
              ))}
              {showTagAdd ? (
                <div className="inline-flex items-center gap-1.5">
                  <input
                    type="text"
                    autoFocus
                    maxLength={FIELD_LIMITS.TAG_MAX_LEN}
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag(e);
                      }
                    }}
                    placeholder="tag"
                    className="w-24 px-2 py-1 rounded-lg bg-[#071112] border border-white/15 text-xs text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddTag}
                    className="text-[#22D392] font-semibold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              ) : (
                tags.length < FIELD_LIMITS.TAGS_MAX_COUNT && (
                  <button
                    type="button"
                    onClick={() => setShowTagAdd(true)}
                    className="text-[#22D392] font-semibold cursor-pointer"
                  >
                    + Tag
                  </button>
                )
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[52px] rounded-2xl bg-[#22D392] hover:bg-[#1EC085] disabled:opacity-50 text-[#051B14] font-display font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#22D392]/15 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{saving ? 'Saving Entry...' : 'Save Transaction'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
