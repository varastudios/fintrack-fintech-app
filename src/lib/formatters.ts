import type { CurrencyCode, FinanceTransaction } from '../types/finance';

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'USD',
  opts?: { showSign?: boolean; compact?: boolean; hideValue?: boolean }
): string {
  if (opts?.hideValue) {
    return '••••••';
  }
  const abs = Math.abs(amount);
  const symbolMap: Record<CurrencyCode, string> = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    JPY: '¥',
    IDR: 'Rp',
  };
  const sym = symbolMap[currency] ?? '$';

  let formatted: string;
  if (opts?.compact && abs >= 1000) {
    const kVal = abs / 1000;
    formatted = `${Number.isInteger(kVal) ? kVal.toFixed(0) : kVal.toFixed(1)}k`;
  } else {
    formatted = abs.toLocaleString('en-US', {
      minimumFractionDigits: currency === 'JPY' ? 0 : 2,
      maximumFractionDigits: currency === 'JPY' ? 0 : 2,
    });
  }

  if (opts?.showSign) {
    const sign = amount < 0 ? '-' : '+';
    return `${sign}${sym}${formatted}`;
  }
  return `${amount < 0 ? '-' : ''}${sym}${formatted}`;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatFullDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }) + ' at ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function getCategoryAccent(category: string): {
  text: string;
  bg: string;
  ring: string;
  stroke: string;
} {
  switch (category) {
    case 'Dining':
      return {
        text: 'text-emerald-400',
        bg: 'bg-emerald-500/15',
        ring: 'border-emerald-500/30',
        stroke: '#22D392',
      };
    case 'Groceries':
      return {
        text: 'text-teal-400',
        bg: 'bg-teal-500/15',
        ring: 'border-teal-500/30',
        stroke: '#2DD4BF',
      };
    case 'Housing':
    case 'Bills':
      return {
        text: 'text-indigo-400',
        bg: 'bg-indigo-500/15',
        ring: 'border-indigo-500/30',
        stroke: '#818CF8',
      };
    case 'Technology':
      return {
        text: 'text-cyan-400',
        bg: 'bg-cyan-500/15',
        ring: 'border-cyan-500/30',
        stroke: '#22D3EE',
      };
    case 'Shopping':
      return {
        text: 'text-amber-400',
        bg: 'bg-amber-500/15',
        ring: 'border-amber-500/30',
        stroke: '#FBBF24',
      };
    case 'Transit':
      return {
        text: 'text-rose-400',
        bg: 'bg-rose-500/15',
        ring: 'border-rose-500/30',
        stroke: '#FB7185',
      };
    case 'Health & Well':
      return {
        text: 'text-violet-400',
        bg: 'bg-violet-500/15',
        ring: 'border-violet-500/30',
        stroke: '#A78BFA',
      };
    case 'Salary':
    case 'Invest':
      return {
        text: 'text-[#22D392]',
        bg: 'bg-[#22D392]/15',
        ring: 'border-[#22D392]/30',
        stroke: '#22D392',
      };
    default:
      return {
        text: 'text-slate-300',
        bg: 'bg-slate-500/15',
        ring: 'border-slate-500/30',
        stroke: '#94A3B8',
      };
  }
}

export function exportTransactionsCsv(transactions: FinanceTransaction[]): void {
  const headers = [
    'Date',
    'Merchant',
    'Description',
    'Category',
    'Type',
    'Amount',
    'Net Impact',
    'Account',
    'Status',
    'Tags',
  ];
  const rows = transactions.map((tx) => [
    tx.dateIso,
    `"${tx.merchant.replace(/"/g, '""')}"`,
    `"${tx.description.replace(/"/g, '""')}"`,
    tx.category,
    tx.type,
    tx.type === 'expense' ? `-${tx.amount.toFixed(2)}` : tx.amount.toFixed(2),
    tx.type === 'expense' ? `-${tx.netAmount.toFixed(2)}` : tx.netAmount.toFixed(2),
    `"${tx.accountLabel.replace(/"/g, '""')}"`,
    tx.status,
    `"${tx.tags.join(', ')}"`,
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `fintrack-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
