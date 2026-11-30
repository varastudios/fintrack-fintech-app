import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import {
  TrendingUp,
  Bell,
  LayoutGrid,
  BarChart3,
  PieChart,
  ReceiptText,
  Plus,
  LogOut,
  LogIn,
  Loader2,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import { ensureUserSeeded } from './lib/seedData';
import {
  DEMO_UID,
  INITIAL_DEMO_ACCOUNTS,
  INITIAL_DEMO_BUDGETS,
  INITIAL_DEMO_PROFILE,
  INITIAL_DEMO_RECEIPT_ITEMS,
  INITIAL_DEMO_SPLITS,
  INITIAL_DEMO_SUBSCRIPTIONS,
  INITIAL_DEMO_TRANSACTIONS,
  INITIAL_DEMO_VAULTS,
} from './lib/demoData';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { HomeView } from './views/HomeView';
import { InsightsView } from './views/InsightsView';
import { BudgetsView } from './views/BudgetsView';
import { ActivityView } from './views/ActivityView';
import { TransactionDetailView } from './views/TransactionDetailView';
import { QuickAddModal } from './views/QuickAddModal';
import {
  AdjustBudgetModal,
  NewGoalModal,
  VaultDepositModal,
} from './components/Modals';
import type {
  AiInsightData,
  CategoryBudget,
  FinanceAccount,
  FinanceTransaction,
  FixedSubscription,
  ReceiptItem,
  TargetVault,
  TransactionSplit,
  TransactionType,
  UserProfile,
} from './types/finance';

type ActiveTab = 'home' | 'insights' | 'budgets' | 'activity';

function FinTrackShell() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<Error | null>(null);
  const [demoMode, setDemoMode] = useState(true);

  const [profile, setProfile] = useState<UserProfile | null>(INITIAL_DEMO_PROFILE);
  const [accounts, setAccounts] = useState<FinanceAccount[]>(INITIAL_DEMO_ACCOUNTS);
  const [transactions, setTransactions] = useState<FinanceTransaction[]>(INITIAL_DEMO_TRANSACTIONS);
  const [budgets, setBudgets] = useState<CategoryBudget[]>(INITIAL_DEMO_BUDGETS);
  const [vaults, setVaults] = useState<TargetVault[]>(INITIAL_DEMO_VAULTS);
  const [subscriptions, setSubscriptions] = useState<FixedSubscription[]>(
    INITIAL_DEMO_SUBSCRIPTIONS
  );
  const [demoSplitsMap, setDemoSplitsMap] = useState<Record<string, TransactionSplit[]>>(
    INITIAL_DEMO_SPLITS
  );
  const [demoReceiptItemsMap, setDemoReceiptItemsMap] = useState<Record<string, ReceiptItem[]>>(
    INITIAL_DEMO_RECEIPT_ITEMS
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [quickAddType, setQuickAddType] = useState<TransactionType | null>(null);
  const [depositVault, setDepositVault] = useState<TargetVault | null>(null);
  const [showNewGoal, setShowNewGoal] = useState(false);
  const [showAdjustBudget, setShowAdjustBudget] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const [aiInsight, setAiInsight] = useState<AiInsightData | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const enterDemoMode = useCallback(() => {
    setProfile(INITIAL_DEMO_PROFILE);
    setAccounts(INITIAL_DEMO_ACCOUNTS);
    setTransactions(INITIAL_DEMO_TRANSACTIONS);
    setBudgets(INITIAL_DEMO_BUDGETS);
    setVaults(INITIAL_DEMO_VAULTS);
    setSubscriptions(INITIAL_DEMO_SUBSCRIPTIONS);
    setDemoSplitsMap(INITIAL_DEMO_SPLITS);
    setDemoReceiptItemsMap(INITIAL_DEMO_RECEIPT_ITEMS);
    setSelectedTxId(null);
    setActiveTab('home');
    setDemoMode(true);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setSeedError(null);
      if (nextUser) {
        setDemoMode(false);
        setSeeding(true);
        try {
          await ensureUserSeeded(nextUser);
        } catch (err) {
          setSeedError(err instanceof Error ? err : new Error(String(err)));
        } finally {
          setSeeding(false);
        }
      } else {
        enterDemoMode();
      }
    });
    return () => unsub();
  }, [enterDemoMode]);

  if (seedError) {
    throw seedError;
  }

  useEffect(() => {
    if (!authReady || !user || seeding || demoMode) return;

    const uid = user.uid;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const unsubAccounts = onSnapshot(
      query(collection(db, 'users', uid, 'accounts'), where('uid', '==', uid)),
      (snap) => {
        setAccounts(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FinanceAccount, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/accounts`)
    );

    const unsubTransactions = onSnapshot(
      query(collection(db, 'users', uid, 'transactions'), where('uid', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FinanceTransaction, 'id'>),
        }));
        list.sort((a, b) => new Date(b.dateIso).getTime() - new Date(a.dateIso).getTime());
        setTransactions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/transactions`)
    );

    const unsubBudgets = onSnapshot(
      query(collection(db, 'users', uid, 'budgets'), where('uid', '==', uid)),
      (snap) => {
        setBudgets(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CategoryBudget, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/budgets`)
    );

    const unsubVaults = onSnapshot(
      query(collection(db, 'users', uid, 'vaults'), where('uid', '==', uid)),
      (snap) => {
        setVaults(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TargetVault, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/vaults`)
    );

    const unsubSubs = onSnapshot(
      query(collection(db, 'users', uid, 'subscriptions'), where('uid', '==', uid)),
      (snap) => {
        setSubscriptions(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FixedSubscription, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/subscriptions`)
    );

    return () => {
      unsubProfile();
      unsubAccounts();
      unsubTransactions();
      unsubBudgets();
      unsubVaults();
      unsubSubs();
    };
  }, [authReady, user, seeding, demoMode]);

  const { netWorth, monthlyIncome, monthlyExpenses, savingsRate, topCategory } = useMemo(() => {
    const accountsTotal = accounts.reduce((sum, a) => sum + a.balance, 0);
    const income = transactions
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    const expenses = transactions
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.netAmount, 0);
    const rate = income > 0 ? Math.max(0, Math.round(((income - expenses) / income) * 100)) : 0;

    const catMap = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type === 'expense') {
        catMap.set(tx.category, (catMap.get(tx.category) ?? 0) + tx.netAmount);
      }
    }
    let topCat = { name: 'Dining', amount: 0 };
    for (const [name, amount] of catMap.entries()) {
      if (amount > topCat.amount) {
        topCat = { name, amount };
      }
    }

    return {
      netWorth: accounts.length > 0 ? accountsTotal : 48250.8,
      monthlyIncome: income,
      monthlyExpenses: expenses,
      savingsRate: rate,
      topCategory: topCat,
    };
  }, [accounts, transactions]);

  const handleRefreshInsight = useCallback(async () => {
    if (!profile) return;
    setAiLoading(true);
    setAiError(null);
    const primaryVault = vaults[0];
    try {
      const res = await fetch('/api/ai/insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          totalSpent: monthlyExpenses,
          monthlyCap: profile.monthlyBudgetCap,
          income: monthlyIncome,
          topCategory: topCategory.name,
          topCategoryAmount: topCategory.amount,
          vaultTitle: primaryVault?.title ?? 'Tokyo Summer Trip',
          vaultRemaining: primaryVault
            ? Math.max(0, primaryVault.targetAmount - primaryVault.currentAmount)
            : 1125,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not refresh insight.');
      }
      setAiInsight(data as AiInsightData);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to fetch AI insight.');
    } finally {
      setAiLoading(false);
    }
  }, [profile, vaults, monthlyExpenses, monthlyIncome, topCategory]);

  const selectedTransaction = useMemo(
    () => transactions.find((t) => t.id === selectedTxId) ?? null,
    [transactions, selectedTxId]
  );

  const notifications = useMemo(() => {
    const alerts: Array<{ id: string; title: string; detail: string; actionTab: ActiveTab }> = [];
    const diningBudget = budgets.find((b) => b.categoryKey === 'Dining');
    if (diningBudget) {
      const diningSpent = transactions
        .filter((t) => t.type === 'expense' && (t.category === 'Dining' || t.category === 'Groceries'))
        .reduce((s, t) => s + t.netAmount, 0);
      const pct = Math.round((diningSpent / diningBudget.limitAmount) * 100);
      if (pct >= 80) {
        alerts.push({
          id: 'alert_budget',
          title: `${diningBudget.name} at ${pct}%`,
          detail: 'Approaching your monthly category limit.',
          actionTab: 'budgets',
        });
      }
    }
    const unusedSub = subscriptions.find((s) => s.status === 'active' && s.unusedDays >= 20);
    if (unusedSub) {
      alerts.push({
        id: 'alert_sub',
        title: `${unusedSub.name} unused ${unusedSub.unusedDays} days`,
        detail: `Save $${unusedSub.amount.toFixed(2)}/mo by pausing.`,
        actionTab: 'insights',
      });
    }
    const splitTx = transactions.find((t) => t.splitEnabled);
    if (splitTx) {
      alerts.push({
        id: 'alert_split',
        title: `Pending split on ${splitTx.merchant}`,
        detail: 'Check participant settlement status.',
        actionTab: 'activity',
      });
    }
    return alerts;
  }, [budgets, transactions, subscriptions]);

  // Demo Mode Mutation Handlers
  const activeUid = demoMode ? DEMO_UID : user?.uid ?? '';

  const handleDemoSaveTx = (tx: FinanceTransaction, items?: ReceiptItem[]) => {
    setTransactions((prev) => [tx, ...prev]);
    if (items && items.length > 0) {
      setDemoReceiptItemsMap((prev) => ({ ...prev, [tx.id]: items }));
    }
    if (tx.type === 'expense' && profile?.roundUpEnabled) {
      const spare = Number((Math.ceil(tx.amount) - tx.amount).toFixed(2));
      if (spare > 0 && spare < 1) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                autoSavedThisMonth: Number(((prev.autoSavedThisMonth || 0) + spare).toFixed(2)),
              }
            : prev
        );
      }
    }
  };

  const handleDemoDepositVault = (vaultId: string, amount: number) => {
    setVaults((prev) =>
      prev.map((v) =>
        v.id === vaultId
          ? { ...v, currentAmount: Number((v.currentAmount + amount).toFixed(2)) }
          : v
      )
    );
  };

  const handleDemoCreateGoal = (goal: Omit<TargetVault, 'id' | 'uid'>) => {
    setVaults((prev) => [
      ...prev,
      {
        id: `vault_${Date.now()}`,
        uid: DEMO_UID,
        ...goal,
      },
    ]);
  };

  const handleDemoSaveBudgets = (cap: number, nextLimits: Record<string, number>) => {
    setProfile((prev) => (prev ? { ...prev, monthlyBudgetCap: cap } : prev));
    setBudgets((prev) =>
      prev.map((b) => ({
        ...b,
        limitAmount: nextLimits[b.id] ?? b.limitAmount,
      }))
    );
  };

  const handleDemoToggleSub = (subId: string) => {
    setSubscriptions((prev) =>
      prev.map((s) =>
        s.id === subId ? { ...s, status: s.status === 'active' ? 'paused' : 'active' } : s
      )
    );
  };

  const handleDemoToggleAuto = (
    field: 'roundUpEnabled' | 'payYourselfFirstEnabled',
    nextVal: boolean
  ) => {
    setProfile((prev) => (prev ? { ...prev, [field]: nextVal } : prev));
  };

  const handleDemoUpdateTx = (txId: string, patch: Partial<FinanceTransaction>) => {
    setTransactions((prev) => prev.map((t) => (t.id === txId ? { ...t, ...patch } : t)));
  };

  const handleDemoSetSplits = (txId: string, nextSplits: TransactionSplit[]) => {
    setDemoSplitsMap((prev) => ({ ...prev, [txId]: nextSplits }));
  };

  const handleDemoDeleteTx = (txId: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== txId));
  };

  if (seeding) {
    return (
      <div className="min-h-screen bg-[#071112] text-slate-200 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-[#22D392] animate-spin" />
        <p className="text-sm text-slate-400">Loading your FinTrack ledger...</p>
      </div>
    );
  }

  if (!user && !demoMode) {
    return <AuthGate onStartDemo={enterDemoMode} />;
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#071112] text-slate-200 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-[#22D392] animate-spin" />
        <p className="text-sm text-slate-400">Syncing Firestore profile...</p>
      </div>
    );
  }

  const initials = (profile.displayName || 'AC')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#071112] text-slate-100 pb-24 md:pb-10">
      {/* Top Bar (3-zone clean header) */}
      <header className="sticky top-0 z-30 bg-[#071112]/90 backdrop-blur-md border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand */}
          <button
            type="button"
            onClick={() => {
              setSelectedTxId(null);
              setActiveTab('home');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="w-8 h-8 rounded-xl bg-[#22D392] text-[#051B14] flex items-center justify-center shadow-md shadow-[#22D392]/20">
              <TrendingUp className="w-4 h-4 stroke-[2.6]" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              Fin<span className="text-[#22D392]">Track</span>
            </span>
          </button>

          {/* Zone 2: Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {(
              [
                { id: 'home', label: 'Home' },
                { id: 'insights', label: 'Insights' },
                { id: 'budgets', label: 'Budgets' },
                { id: 'activity', label: 'Activity' },
              ] as const
            ).map((item) => {
              const isActive = !selectedTransaction && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedTxId(null);
                    setActiveTab(item.id);
                  }}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-[#22D392] border-[#22D392]'
                      : 'text-slate-400 border-transparent hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Actions & Profile */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setQuickAddType('expense')}
              className="hidden md:inline-flex min-h-[38px] px-4 rounded-xl bg-[#22D392] hover:bg-[#1EC085] text-[#051B14] font-display font-bold text-xs items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Quick Add</span>
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifications((v) => !v);
                  setShowProfileMenu(false);
                }}
                className="min-h-[40px] min-w-[40px] rounded-full bg-[#0E1A1C] border border-white/10 hover:border-white/20 flex items-center justify-center text-slate-300 cursor-pointer relative"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-rose-400" />
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 top-full mt-2 w-72 bg-[#0E1A1C] border border-white/10 rounded-2xl p-3 shadow-2xl space-y-2 z-40">
                  <p className="text-xs font-semibold text-white px-1">Alerts &amp; Pacing</p>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-400 px-1 py-2">All budgets and splits look healthy.</p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setShowNotifications(false);
                          setSelectedTxId(null);
                          setActiveTab(n.actionTab);
                        }}
                        className="w-full text-left p-2.5 rounded-xl bg-[#132225] hover:bg-[#182C30] transition-colors cursor-pointer"
                      >
                        <p className="text-xs font-semibold text-white">{n.title}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">{n.detail}</p>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Avatar / Account */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu((v) => !v);
                  setShowNotifications(false);
                }}
                className="w-10 h-10 rounded-full border border-white/15 overflow-hidden bg-[#132225] flex items-center justify-center text-xs font-bold text-[#22D392] cursor-pointer"
                aria-label="Account menu"
              >
                {profile.photoUrl ? (
                  <img
                    src={profile.photoUrl}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  initials
                )}
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 top-full mt-2 w-60 bg-[#0E1A1C] border border-white/10 rounded-2xl p-2 shadow-2xl space-y-1 z-40">
                  <div className="px-3 py-2 border-b border-white/5">
                    <p className="text-xs font-semibold text-white truncate">
                      {profile.displayName}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {demoMode ? 'Interactive Portfolio Preview' : user?.email}
                    </p>
                  </div>
                  {demoMode ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          void signInWithPopup(auth, googleProvider);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#22D392] hover:bg-[#22D392]/10 flex items-center gap-2 cursor-pointer"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>Sign in with Google</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          enterDemoMode();
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-white/5 flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Reset Sample Data</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        void signOut(auth);
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-rose-300 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7">
        {selectedTransaction ? (
          <TransactionDetailView
            uid={activeUid}
            currency={profile.currency}
            transaction={selectedTransaction}
            budgets={budgets}
            transactions={transactions}
            isDemo={demoMode}
            demoSplits={demoSplitsMap[selectedTransaction.id]}
            demoReceiptItems={demoReceiptItemsMap[selectedTransaction.id]}
            onDemoUpdateTransaction={handleDemoUpdateTx}
            onDemoSetSplits={handleDemoSetSplits}
            onDemoDeleteTransaction={handleDemoDeleteTx}
            onBack={() => setSelectedTxId(null)}
          />
        ) : activeTab === 'home' ? (
          <HomeView
            profile={profile}
            netWorth={netWorth}
            monthlyIncome={monthlyIncome}
            monthlyExpenses={monthlyExpenses}
            savingsRate={savingsRate}
            transactions={transactions}
            vaults={vaults}
            aiInsight={aiInsight}
            aiLoading={aiLoading}
            aiError={aiError}
            onRefreshInsight={handleRefreshInsight}
            onOpenQuickAdd={(t = 'expense') => setQuickAddType(t)}
            onSelectTransaction={(tx) => setSelectedTxId(tx.id)}
            onOpenVaultDeposit={(v) => setDepositVault(v)}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenAdjustBudget={() => setShowAdjustBudget(true)}
          />
        ) : activeTab === 'insights' ? (
          <InsightsView
            uid={activeUid}
            profile={profile}
            transactions={transactions}
            subscriptions={subscriptions}
            isDemo={demoMode}
            onDemoToggleSubscription={handleDemoToggleSub}
          />
        ) : activeTab === 'budgets' ? (
          <BudgetsView
            uid={activeUid}
            profile={profile}
            budgets={budgets}
            vaults={vaults}
            transactions={transactions}
            isDemo={demoMode}
            onDemoToggleAutomation={handleDemoToggleAuto}
            onOpenAdjustBudget={() => setShowAdjustBudget(true)}
            onOpenNewGoal={() => setShowNewGoal(true)}
            onOpenVaultDeposit={(v) => setDepositVault(v)}
          />
        ) : (
          <ActivityView
            currency={profile.currency}
            transactions={transactions}
            onSelectTransaction={(tx) => setSelectedTxId(tx.id)}
            onOpenQuickAdd={() => setQuickAddType('expense')}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Navigation (with floating center + button) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#081315]/95 backdrop-blur-md border-t border-white/[0.07] px-2 pb-[env(safe-area-inset-bottom)]"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 items-center h-16 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => {
              setSelectedTxId(null);
              setActiveTab('home');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              !selectedTransaction && activeTab === 'home' ? 'text-[#22D392]' : 'text-slate-400'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="text-[10px] font-medium">Home</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedTxId(null);
              setActiveTab('insights');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              !selectedTransaction && activeTab === 'insights' ? 'text-[#22D392]' : 'text-slate-400'
            }`}
          >
            <BarChart3 className="w-5 h-5" />
            <span className="text-[10px] font-medium">Insights</span>
          </button>

          <div className="flex items-center justify-center -mt-5">
            <button
              type="button"
              onClick={() => setQuickAddType('expense')}
              className="w-13 h-13 rounded-full bg-[#22D392] hover:bg-[#1EC085] text-[#051B14] flex items-center justify-center shadow-lg shadow-[#22D392]/30 active:scale-95 transition-transform cursor-pointer"
              aria-label="Quick Add Transaction"
            >
              <Plus className="w-6 h-6 stroke-[2.5]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedTxId(null);
              setActiveTab('budgets');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              !selectedTransaction && activeTab === 'budgets' ? 'text-[#22D392]' : 'text-slate-400'
            }`}
          >
            <PieChart className="w-5 h-5" />
            <span className="text-[10px] font-medium">Budgets</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedTxId(null);
              setActiveTab('activity');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              !selectedTransaction && activeTab === 'activity' ? 'text-[#22D392]' : 'text-slate-400'
            }`}
          >
            <ReceiptText className="w-5 h-5" />
            <span className="text-[10px] font-medium">Activity</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      {quickAddType && (
        <QuickAddModal
          uid={activeUid}
          profile={profile}
          accounts={accounts}
          budgets={budgets}
          initialType={quickAddType}
          isDemo={demoMode}
          onDemoSave={handleDemoSaveTx}
          onClose={() => setQuickAddType(null)}
        />
      )}

      {depositVault && (
        <VaultDepositModal
          uid={activeUid}
          vault={depositVault}
          currency={profile.currency}
          isDemo={demoMode}
          onDemoDeposit={handleDemoDepositVault}
          onClose={() => setDepositVault(null)}
        />
      )}

      {showNewGoal && (
        <NewGoalModal
          uid={activeUid}
          currency={profile.currency}
          isDemo={demoMode}
          onDemoCreateGoal={handleDemoCreateGoal}
          onClose={() => setShowNewGoal(false)}
        />
      )}

      {showAdjustBudget && (
        <AdjustBudgetModal
          uid={activeUid}
          monthlyCap={profile.monthlyBudgetCap}
          budgets={budgets}
          isDemo={demoMode}
          onDemoSaveBudgets={handleDemoSaveBudgets}
          onClose={() => setShowAdjustBudget(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FinTrackShell />
    </ErrorBoundary>
  );
}
