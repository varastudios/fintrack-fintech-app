import type { Timestamp } from 'firebase/firestore';

export type TransactionType = 'expense' | 'income' | 'transfer';
export type TransactionStatus = 'cleared' | 'pending';
export type RepeatCycle = 'none' | 'weekly' | 'monthly';
export type SplitMode = 'equal' | 'itemized';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'JPY' | 'IDR';

export const TRANSACTION_CATEGORIES = [
  'Dining',
  'Shopping',
  'Groceries',
  'Transit',
  'Fun',
  'Bills',
  'Salary',
  'Invest',
  'Health & Well',
  'Technology',
  'Housing',
] as const;

export type TransactionCategory = (typeof TRANSACTION_CATEGORIES)[number];

export const FIELD_LIMITS = {
  DISPLAY_NAME_MAX: 80,
  MERCHANT_MAX: 100,
  DESCRIPTION_MAX: 180,
  MEMO_MAX: 300,
  TAG_MAX_LEN: 32,
  TAGS_MAX_COUNT: 6,
  VAULT_TITLE_MAX: 80,
  VAULT_SUBTITLE_MAX: 120,
  BUDGET_NAME_MAX: 80,
  SPLIT_NAME_MAX: 80,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  photoUrl?: string;
  currency: CurrencyCode;
  monthlyBudgetCap: number;
  netWorthBase: number;
  roundUpEnabled: boolean;
  payYourselfFirstEnabled: boolean;
  payYourselfFirstPct: number;
  autoSavedThisMonth: number;
  seeded: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  verifiedTier: 'Standard' | 'Verified Pro';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FinanceAccount {
  id: string;
  uid: string;
  name: string;
  institution: string;
  last4: string;
  type: 'checking' | 'credit' | 'savings' | 'investment';
  balance: number;
  rewardsRate: number;
}

export interface FinanceTransaction {
  id: string;
  uid: string;
  type: TransactionType;
  amount: number;
  netAmount: number;
  merchant: string;
  description: string;
  category: TransactionCategory;
  accountId: string;
  accountLabel: string;
  dateIso: string;
  status: TransactionStatus;
  repeatCycle: RepeatCycle;
  tags: string[];
  memo: string;
  rewardsPoints: number;
  taxDeductibleNote: string;
  splitEnabled: boolean;
  splitMode: SplitMode;
  receiptConfidence?: number;
  receiptFilename?: string;
  receiptImageUrl?: string;
  receiptSubtotal?: number;
  receiptTax?: number;
  receiptTip?: number;
}

export interface TransactionSplit {
  id: string;
  uid: string;
  name: string;
  role: 'cardholder' | 'splitter';
  shareAmount: number;
  status: 'paid' | 'settled' | 'pending';
  statusNote: string;
}

export interface ReceiptItem {
  id: string;
  uid: string;
  quantity: number;
  name: string;
  price: number;
}

export interface CategoryBudget {
  id: string;
  uid: string;
  name: string;
  categoryKey: string;
  limitAmount: number;
  iconKey: string;
}

export interface TargetVault {
  id: string;
  uid: string;
  title: string;
  subtitle: string;
  targetAmount: number;
  currentAmount: number;
  apy: number;
  autoSaveMonthly: number;
  targetDateLabel: string;
  imageUrl?: string;
  iconKey: string;
}

export interface FixedSubscription {
  id: string;
  uid: string;
  name: string;
  amount: number;
  billingCycle: 'monthly' | 'yearly';
  colorHex: string;
  unusedDays: number;
  status: 'active' | 'paused';
}

export interface AiInsightData {
  headline: string;
  message: string;
  highlightAmount: string;
  vaultName: string;
}

export interface ScannedReceiptResult {
  merchant: string;
  dateIso?: string;
  category: TransactionCategory;
  items: Array<{ quantity: number; name: string; price: number }>;
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
  confidence: number;
  suggestedTags?: string[];
}
