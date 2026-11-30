import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { FIELD_LIMITS } from '../types/finance';

export async function ensureUserSeeded(user: User): Promise<void> {
  const userRef = doc(db, 'users', user.uid);
  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
  }

  if (userSnap.exists() && userSnap.data()?.seeded === true) {
    return;
  }

  const now = serverTimestamp();
  const batch = writeBatch(db);

  const safeDisplayName = (user.displayName || 'Alex Chen').slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX);
  const firstName = safeDisplayName.split(' ')[0] || 'Alex';

  batch.set(userRef, {
    uid: user.uid,
    displayName: safeDisplayName,
    photoUrl: (user.photoURL || '').slice(0, 512),
    currency: 'USD',
    monthlyBudgetCap: 4500,
    netWorthBase: 43011.2,
    roundUpEnabled: true,
    payYourselfFirstEnabled: true,
    payYourselfFirstPct: 20,
    autoSavedThisMonth: 42.5,
    seeded: true,
    createdAt: now,
    updatedAt: now,
  });

  const privateRef = doc(db, 'users', user.uid, 'private', 'profile');
  batch.set(privateRef, {
    uid: user.uid,
    email: (user.email || 'user@example.com').slice(0, 160),
    verifiedTier: 'Verified Pro',
    createdAt: now,
    updatedAt: now,
  });

  // Accounts summing cleanly with monthly surplus to ~$48,250.80 net worth
  const accounts = [
    {
      id: 'acc_chase_sapphire',
      name: 'Chase Sapphire Reserve',
      institution: 'Chase',
      last4: '4821',
      type: 'credit',
      balance: -1240.4,
      rewardsRate: 3,
    },
    {
      id: 'acc_mercury_checking',
      name: 'Mercury Checking',
      institution: 'Mercury',
      last4: '1094',
      type: 'checking',
      balance: 18691.2,
      rewardsRate: 0,
    },
    {
      id: 'acc_fidelity_brokerage',
      name: 'Fidelity Brokerage',
      institution: 'Fidelity',
      last4: '8820',
      type: 'investment',
      balance: 30800.0,
      rewardsRate: 0,
    },
  ];

  for (const { id, ...acc } of accounts) {
    batch.set(doc(db, 'users', user.uid, 'accounts', id), {
      ...acc,
      uid: user.uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Budgets matching the 5 tracked limits in Screen 4
  const budgets = [
    { id: 'bud_dining', name: 'Groceries & Dining', categoryKey: 'Dining', limitAmount: 800, iconKey: 'utensils' },
    { id: 'bud_housing', name: 'Rent & Utilities', categoryKey: 'Housing', limitAmount: 1450, iconKey: 'home' },
    { id: 'bud_fun', name: 'Entertainment & Leisure', categoryKey: 'Fun', limitAmount: 400, iconKey: 'gamepad' },
    { id: 'bud_transit', name: 'Transportation', categoryKey: 'Transit', limitAmount: 250, iconKey: 'train' },
    { id: 'bud_wellness', name: 'Personal Care & Wellness', categoryKey: 'Health & Well', limitAmount: 200, iconKey: 'heart' },
  ];

  for (const { id, ...b } of budgets) {
    batch.set(doc(db, 'users', user.uid, 'budgets', id), {
      ...b,
      uid: user.uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Dedicated Goals / Target Vaults matching Screens 1 & 4
  const vaults = [
    {
      id: 'vault_tokyo',
      title: 'Tokyo Summer Trip',
      subtitle: 'Est. Completion: June 2026',
      targetAmount: 4500,
      currentAmount: 3375,
      apy: 4.15,
      autoSaveMonthly: 250,
      targetDateLabel: 'Auto-save $250/mo active',
      imageUrl: '/src/assets/images/tokyo_summer_trip_1795963885226.jpg',
      iconKey: 'plane',
    },
    {
      id: 'vault_emergency',
      title: 'Emergency Fund',
      subtitle: 'High-yield vault: 4.85% APY',
      targetAmount: 15000,
      currentAmount: 12000,
      apy: 4.85,
      autoSaveMonthly: 500,
      targetDateLabel: 'Earned $48.50 interest this cycle',
      iconKey: 'shield',
    },
    {
      id: 'vault_tech',
      title: 'Tech / Workstation',
      subtitle: 'Studio Display & Desk Upgrade',
      targetAmount: 2500,
      currentAmount: 2100,
      apy: 3.9,
      autoSaveMonthly: 150,
      targetDateLabel: '84% funded',
      iconKey: 'laptop',
    },
    {
      id: 'vault_portfolio',
      title: 'Portfolio Booster',
      subtitle: 'Index funds allocation',
      targetAmount: 10000,
      currentAmount: 4800,
      apy: 7.4,
      autoSaveMonthly: 400,
      targetDateLabel: 'Next buy order in 4 days',
      imageUrl: '/src/assets/images/portfolio_booster_1795963886237.jpg',
      iconKey: 'trending',
    },
  ];

  for (const { id, ...v } of vaults) {
    batch.set(doc(db, 'users', user.uid, 'vaults', id), {
      ...v,
      uid: user.uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Fixed Subscriptions matching Screen 2 ($184/mo)
  const subscriptions = [
    { id: 'sub_spotify', name: 'Spotify Duo', amount: 14.99, billingCycle: 'monthly', colorHex: '#22D392', unusedDays: 1, status: 'active' },
    { id: 'sub_netflix', name: 'Netflix 4K', amount: 19.99, billingCycle: 'monthly', colorHex: '#EF4444', unusedDays: 28, status: 'active' },
    { id: 'sub_figma', name: 'Figma Pro', amount: 15.0, billingCycle: 'monthly', colorHex: '#A855F7', unusedDays: 0, status: 'active' },
    { id: 'sub_icloud', name: 'iCloud+ 2TB', amount: 9.99, billingCycle: 'monthly', colorHex: '#38BDF8', unusedDays: 0, status: 'active' },
    { id: 'sub_nyt', name: 'NYT Digital', amount: 17.0, billingCycle: 'monthly', colorHex: '#64748B', unusedDays: 6, status: 'active' },
    { id: 'sub_equinox', name: 'Equinox+ Digital', amount: 107.03, billingCycle: 'monthly', colorHex: '#F97316', unusedDays: 2, status: 'active' },
  ];

  for (const { id, ...s } of subscriptions) {
    batch.set(doc(db, 'users', user.uid, 'subscriptions', id), {
      ...s,
      uid: user.uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Transactions matching Screens 1, 2, 3
  const baseDate = new Date();
  const daysAgo = (d: number, hour = 11, min = 30) => {
    const dt = new Date(baseDate);
    dt.setDate(dt.getDate() - d);
    dt.setHours(hour, min, 0, 0);
    return dt.toISOString();
  };

  const transactions = [
    {
      id: 'tx_stripe_payout',
      type: 'income',
      amount: 2400.0,
      netAmount: 2400.0,
      merchant: 'Stripe Inc',
      description: 'Freelance Client Payout',
      category: 'Salary',
      accountId: 'acc_mercury_checking',
      accountLabel: 'Mercury Checking (••1094)',
      dateIso: daysAgo(0, 10, 45),
      status: 'cleared',
      repeatCycle: 'none',
      tags: ['client', 'direct-deposit'],
      memo: 'Design systems advisory sprint milestone 2.',
      rewardsPoints: 0,
      taxDeductibleNote: '1099 Income',
      splitEnabled: false,
      splitMode: 'equal',
    },
    {
      id: 'tx_blue_bottle_mint',
      type: 'expense',
      amount: 86.4,
      netAmount: 28.8,
      merchant: 'Blue Bottle Coffee – Mint Plaza',
      description: 'Q4 design roadmap sync',
      category: 'Dining',
      accountId: 'acc_chase_sapphire',
      accountLabel: 'Chase Sapphire Reserve (••4821)',
      dateIso: daysAgo(0, 14, 45),
      status: 'cleared',
      repeatCycle: 'none',
      tags: ['lunch', 'client-catchup', 'coffee'],
      memo: 'Q4 design roadmap sync over drip coffee & toasts with Michael & Sarah.',
      rewardsPoints: 259,
      taxDeductibleNote: '50% Deductible · Schedule C',
      splitEnabled: true,
      splitMode: 'equal',
      receiptConfidence: 99.4,
      receiptFilename: 'receipt_mint_plaza_892.pdf',
      receiptImageUrl: '/src/assets/images/sample_coffee_receipt_1795963902397.jpg',
      receiptSubtotal: 57.0,
      receiptTax: 4.92,
      receiptTip: 11.4,
    },
    {
      id: 'tx_apple_store',
      type: 'expense',
      amount: 69.0,
      netAmount: 69.0,
      merchant: 'Apple Store',
      description: 'MacBook USB-C Hub',
      category: 'Technology',
      accountId: 'acc_chase_sapphire',
      accountLabel: 'Chase Sapphire Reserve (••4821)',
      dateIso: daysAgo(1, 16, 15),
      status: 'cleared',
      repeatCycle: 'none',
      tags: ['hardware', 'workstation'],
      memo: 'Replacement Thunderbolt dock adapter for desk setup.',
      rewardsPoints: 69,
      taxDeductibleNote: '100% Deductible · Equipment',
      splitEnabled: false,
      splitMode: 'equal',
    },
    {
      id: 'tx_blue_bottle_hayes',
      type: 'expense',
      amount: 6.5,
      netAmount: 6.5,
      merchant: 'Blue Bottle Coffee',
      description: 'Hayes Valley Espresso',
      category: 'Dining',
      accountId: 'acc_chase_sapphire',
      accountLabel: 'Chase Sapphire Reserve (••4821)',
      dateIso: daysAgo(2, 9, 10),
      status: 'cleared',
      repeatCycle: 'none',
      tags: ['coffee'],
      memo: 'Morning espresso before studio standup.',
      rewardsPoints: 20,
      taxDeductibleNote: '',
      splitEnabled: false,
      splitMode: 'equal',
    },
    {
      id: 'tx_equinox',
      type: 'expense',
      amount: 220.0,
      netAmount: 220.0,
      merchant: 'Equinox Fitness Club',
      description: 'Monthly Membership',
      category: 'Health & Well',
      accountId: 'acc_chase_sapphire',
      accountLabel: 'Chase Sapphire Reserve (••4821)',
      dateIso: daysAgo(4, 8, 0),
      status: 'cleared',
      repeatCycle: 'monthly',
      tags: ['fitness', 'auto'],
      memo: 'Monthly all-access membership auto-charge.',
      rewardsPoints: 220,
      taxDeductibleNote: '',
      splitEnabled: false,
      splitMode: 'equal',
    },
    {
      id: 'tx_retainer_income',
      type: 'income',
      amount: 6050.0,
      netAmount: 6050.0,
      merchant: 'Linear Labs Studio',
      description: 'Product Design Retainer',
      category: 'Salary',
      accountId: 'acc_mercury_checking',
      accountLabel: 'Mercury Checking (••1094)',
      dateIso: daysAgo(12, 9, 30),
      status: 'cleared',
      repeatCycle: 'monthly',
      tags: ['retainer'],
      memo: 'Monthly product design retainer.',
      rewardsPoints: 0,
      taxDeductibleNote: 'W-2 / Retainer',
      splitEnabled: false,
      splitMode: 'equal',
    },
    {
      id: 'tx_housing_rent',
      type: 'expense',
      amount: 1450.0,
      netAmount: 1450.0,
      merchant: 'Summit Properties',
      description: 'Rent, Power & Fiber Optic',
      category: 'Housing',
      accountId: 'acc_mercury_checking',
      accountLabel: 'Mercury Checking (••1094)',
      dateIso: daysAgo(15, 7, 0),
      status: 'cleared',
      repeatCycle: 'monthly',
      tags: ['rent', 'utilities'],
      memo: 'Monthly apartment rent and Sonic fiber bundle.',
      rewardsPoints: 0,
      taxDeductibleNote: 'Home Office Partial',
      splitEnabled: false,
      splitMode: 'equal',
    },
    {
      id: 'tx_whole_foods',
      type: 'expense',
      amount: 584.9,
      netAmount: 584.9,
      merchant: 'Whole Foods Market',
      description: 'Monthly Groceries & Produce',
      category: 'Dining',
      accountId: 'acc_chase_sapphire',
      accountLabel: 'Chase Sapphire Reserve (••4821)',
      dateIso: daysAgo(8, 18, 20),
      status: 'cleared',
      repeatCycle: 'none',
      tags: ['groceries'],
      memo: 'Weekly pantry restock and meal prep.',
      rewardsPoints: 585,
      taxDeductibleNote: '',
      splitEnabled: false,
      splitMode: 'equal',
    },
    {
      id: 'tx_aws_cloud',
      type: 'expense',
      amount: 271.0,
      netAmount: 271.0,
      merchant: 'AWS & Cloud Compute',
      description: 'SaaS, Cloud Compute, Audio',
      category: 'Technology',
      accountId: 'acc_chase_sapphire',
      accountLabel: 'Chase Sapphire Reserve (••4821)',
      dateIso: daysAgo(10, 12, 0),
      status: 'cleared',
      repeatCycle: 'monthly',
      tags: ['saas', 'cloud'],
      memo: 'Production cloud instances and storage.',
      rewardsPoints: 271,
      taxDeductibleNote: '100% Deductible · Software',
      splitEnabled: false,
      splitMode: 'equal',
    },
    {
      id: 'tx_shopping_everlane',
      type: 'expense',
      amount: 290.2,
      netAmount: 290.2,
      merchant: 'Aesop & Everlane',
      description: 'Apparel & Interior Accents',
      category: 'Shopping',
      accountId: 'acc_chase_sapphire',
      accountLabel: 'Chase Sapphire Reserve (••4821)',
      dateIso: daysAgo(18, 15, 40),
      status: 'cleared',
      repeatCycle: 'none',
      tags: ['apparel', 'home'],
      memo: 'Autumn knitwear and studio ceramic.',
      rewardsPoints: 290,
      taxDeductibleNote: '',
      splitEnabled: false,
      splitMode: 'equal',
    },
    {
      id: 'tx_transit_uber',
      type: 'expense',
      amount: 210.0,
      netAmount: 210.0,
      merchant: 'Uber & Caltrain Pass',
      description: 'Commuter Rail & Rideshare',
      category: 'Transit',
      accountId: 'acc_chase_sapphire',
      accountLabel: 'Chase Sapphire Reserve (••4821)',
      dateIso: daysAgo(20, 17, 10),
      status: 'cleared',
      repeatCycle: 'none',
      tags: ['commute'],
      memo: 'Monthly commuter pass and airport rides.',
      rewardsPoints: 630,
      taxDeductibleNote: '',
      splitEnabled: false,
      splitMode: 'equal',
    },
  ];

  for (const { id, ...tx } of transactions) {
    batch.set(doc(db, 'users', user.uid, 'transactions', id), {
      ...tx,
      uid: user.uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Splits for Blue Bottle Mint Plaza
  const splits = [
    {
      id: 'split_self',
      name: `${firstName} (You)`,
      role: 'cardholder',
      shareAmount: 28.8,
      status: 'paid',
      statusNote: 'Paid $86.40 upfront · Owes $28.80',
    },
    {
      id: 'split_sarah',
      name: 'Sarah Jenkins',
      role: 'splitter',
      shareAmount: 28.8,
      status: 'pending',
      statusNote: 'Pending request',
    },
    {
      id: 'split_michael',
      name: 'Michael Chen',
      role: 'splitter',
      shareAmount: 28.8,
      status: 'settled',
      statusNote: 'Settled via Venmo',
    },
  ];

  for (const { id, ...sp } of splits) {
    batch.set(doc(db, 'users', user.uid, 'transactions', 'tx_blue_bottle_mint', 'splits', id), {
      ...sp,
      uid: user.uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Receipt items for Blue Bottle Mint Plaza
  const receiptItems = [
    { id: 'item_1', quantity: 2, name: 'Single Origin Pour Over', price: 14.0 },
    { id: 'item_2', quantity: 1, name: 'Hayes Valley Espresso', price: 4.5 },
    { id: 'item_3', quantity: 2, name: 'Avocado Toast with Poached Egg', price: 32.0 },
    { id: 'item_4', quantity: 1, name: 'Almond Croissant', price: 6.5 },
  ];

  for (const { id, ...item } of receiptItems) {
    batch.set(doc(db, 'users', user.uid, 'transactions', 'tx_blue_bottle_mint', 'receiptItems', id), {
      ...item,
      uid: user.uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/seed`);
  }
}
