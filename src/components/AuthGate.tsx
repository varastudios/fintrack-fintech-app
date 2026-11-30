import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { TrendingUp, ShieldCheck, Sparkles, Receipt, ArrowRight, Play } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

export function AuthGate({ onStartDemo }: { onStartDemo: () => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#071112] text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#0E1A1C] border border-white/10 rounded-3xl p-7 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#22D392] flex items-center justify-center text-[#051B14] shadow-lg shadow-[#22D392]/20">
            <TrendingUp className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">
              FinTrack
            </h1>
            <p className="text-xs text-slate-400">Personal Wealth &amp; Ledger</p>
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-white">
            Your capital, budgets, and shared splits in real time.
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Sign in with Google to sync your net worth, target vaults, category caps, and Vision OCR receipts across devices.
          </p>
        </div>

        <div className="space-y-3 border-t border-white/5 pt-5">
          <div className="flex items-center gap-3 text-sm text-slate-300">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-[#22D392] shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <span>AI spending insights &amp; automated budget pacing</span>
          </div>
          <div className="flex items-center gap-3 text-sm text-slate-300">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-[#22D392] shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <span>Instant Vision OCR receipt scanning &amp; friend splits</span>
          </div>
          <div className="flex items-center gap-3 text-sm text-slate-300">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-[#22D392] shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <span>Private Firestore ledger protected per verified account</span>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#22D392] hover:bg-[#1EC085] disabled:opacity-60 text-[#051B14] font-display font-bold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <span>{loading ? 'Connecting account...' : 'Continue with Google'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onStartDemo}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-2xl bg-[#132225] hover:bg-[#182C30] border border-white/10 hover:border-[#22D392]/40 text-slate-100 font-display font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-[#22D392] fill-[#22D392]" />
            <span>Try Interactive Demo</span>
          </button>
          <p className="text-[11px] text-center text-slate-400">
            Explore all 5 FinTrack screens with sample data—no sign-in required.
          </p>
        </div>
      </div>
    </div>
  );
}
