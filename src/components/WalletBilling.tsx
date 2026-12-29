import { useCallback, useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { apiRequest, formatRelativeDate } from '../lib/api.ts';
import type {
  CreditPack,
  CreditTransaction,
  PlanId,
  PlanSpec,
  PublicUser,
} from '../lib/types.ts';

interface WalletBillingProps {
  mode: 'wallet' | 'subscriptions';
  user: PublicUser | null;
  plans: PlanSpec[];
  creditPacks: CreditPack[];
  onUserUpdate: (user: PublicUser) => void;
  onCreditsChange: (credits: number) => void;
  onRequireAuth: () => void;
}

export function WalletBilling({
  mode,
  user,
  plans,
  creditPacks,
  onUserUpdate,
  onCreditsChange,
  onRequireAuth,
}: WalletBillingProps) {
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [billingMode, setBillingMode] = useState('preview_sandbox');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadWallet = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await apiRequest<{
        credits: number;
        transactions: CreditTransaction[];
        billingMode: string;
      }>('/api/wallet');
      setTransactions(res.transactions);
      setBillingMode(res.billingMode);
      onCreditsChange(res.credits);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load wallet.');
    } finally {
      setLoading(false);
    }
  }, [user, onCreditsChange]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  const handleTopup = async (packId: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setBusyId(packId);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{
        credits: number;
        transaction: CreditTransaction;
        note: string;
      }>('/api/wallet/topup', {
        method: 'POST',
        body: JSON.stringify({ packId }),
      });
      onCreditsChange(res.credits);
      setTransactions((prev) => [res.transaction, ...prev]);
      setNotice(res.note);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Top-up failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSelectPlan = async (planId: PlanId) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setBusyId(planId);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{
        user: PublicUser;
        note: string;
      }>('/api/subscription/select', {
        method: 'POST',
        body: JSON.stringify({ planId }),
      });
      onUserUpdate(res.user);
      setNotice(res.note);
      await loadWallet();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Plan change failed.');
    } finally {
      setBusyId(null);
    }
  };

  if (mode === 'subscriptions') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">Subscription Management</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Active plan tiers and monthly credit allocations · Checkout runs in{' '}
            {billingMode === 'live' ? 'live Stripe billing' : 'preview sandbox mode (no real card charged)'}
          </p>
        </div>

        {notice && (
          <div className="rounded-xl border border-violet-400/35 bg-violet-500/10 px-4 py-3 text-xs text-violet-100">
            {notice}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = user?.planId === plan.id;
            return (
              <div
                key={plan.id}
                className={`flex flex-col rounded-2xl p-6 ${
                  isCurrent ? 'bk-glass-elevated border-violet-400/50' : 'bk-glass'
                }`}
              >
                <p className="text-xs text-violet-300">{plan.audience}</p>
                <h3 className="mt-1.5 font-display text-2xl font-semibold text-white">{plan.name}</h3>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-semibold tabular-nums text-white">
                    ${plan.priceMonthlyUsd}
                  </span>
                  <span className="text-sm text-zinc-400">/ month</span>
                </div>
                <p className="mt-1.5 font-mono text-xs tabular-nums text-zinc-400">
                  {plan.monthlyCredits.toLocaleString()} credits · Up to {plan.maxResolution}
                </p>

                <ul className="mt-5 flex-1 space-y-2.5 text-sm text-zinc-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  disabled={isCurrent || busyId === plan.id}
                  onClick={() => handleSelectPlan(plan.id)}
                  className={`mt-7 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-colors ${
                    isCurrent
                      ? 'bg-white/[0.06] text-zinc-400 cursor-default'
                      : 'bg-violet-600 text-white hover:bg-violet-500 bk-violet-glow'
                  }`}
                >
                  {busyId === plan.id && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isCurrent ? 'Current Plan' : `Switch to ${plan.name}`}
                </button>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-zinc-500">
          External API requirement: connect Stripe or Razorpay webhooks (`STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`) to enforce verified live recurring payments in production.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">Credit Wallet</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Transparent ledger of generation debits, automatic error refunds, and marketplace earnings
          </p>
        </div>
        {user && (
          <div className="bk-glass rounded-xl px-5 py-3 text-right">
            <p className="text-xs text-zinc-400">Available Balance</p>
            <p className="font-display text-3xl font-semibold tabular-nums text-white">
              {user.credits.toLocaleString()} <span className="text-sm font-normal text-violet-300">cr</span>
            </p>
          </div>
        )}
      </div>

      {!user && (
        <div className="bk-glass rounded-2xl p-8 text-center">
          <p className="font-display text-lg font-semibold text-white">Sign in to manage credits</p>
          <p className="mt-1 text-sm text-zinc-400">
            New accounts start with 120 credits and full ledger tracking.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-5 rounded-xl bg-violet-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
          >
            Sign In
          </button>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-violet-400/35 bg-violet-500/10 px-4 py-3 text-xs text-violet-100">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div>
        <h3 className="mb-3 font-display text-lg font-semibold text-white">
          Credit Packs · Preview Sandbox Checkout
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {creditPacks.map((pack) => (
            <div key={pack.id} className="bk-glass flex flex-col rounded-2xl p-5">
              <p className="text-xs text-violet-300">{pack.name}</p>
              <p className="mt-2 font-display text-3xl font-semibold tabular-nums text-white">
                {(pack.credits + pack.bonus).toLocaleString()}
              </p>
              <p className="text-xs text-zinc-400">
                {pack.credits.toLocaleString()} base{pack.bonus > 0 ? ` + ${pack.bonus} bonus` : ''}
              </p>
              <button
                type="button"
                disabled={busyId === pack.id}
                onClick={() => handleTopup(pack.id)}
                className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-violet-600/25 py-2 text-xs font-semibold tabular-nums text-violet-200 transition-colors hover:bg-violet-600 hover:text-white"
              >
                {busyId === pack.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Add Pack (${pack.priceUsd} demo)
              </button>
            </div>
          ))}
        </div>
      </div>

      {user && (
        <div className="bk-glass overflow-hidden rounded-2xl">
          <div className="border-b border-violet-300/10 px-5 py-4">
            <h3 className="font-display text-base font-semibold text-white">Transaction Ledger</h3>
          </div>
          {loading ? (
            <div className="p-6 text-sm text-zinc-400">Loading ledger...</div>
          ) : transactions.length === 0 ? (
            <div className="p-6 text-sm text-zinc-500">No credit transactions recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-violet-300/10 text-zinc-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Description</th>
                    <th className="px-5 py-3 font-medium">Type</th>
                    <th className="px-5 py-3 text-right font-medium">Delta</th>
                    <th className="px-5 py-3 text-right font-medium">Balance</th>
                    <th className="px-5 py-3 text-right font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-300/10">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-3 text-zinc-200">{tx.description}</td>
                      <td className="px-5 py-3 font-mono text-zinc-400">{tx.type}</td>
                      <td
                        className={`px-5 py-3 text-right font-mono tabular-nums ${
                          tx.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-zinc-300">
                        {tx.balanceAfter}
                      </td>
                      <td className="px-5 py-3 text-right text-zinc-500 whitespace-nowrap">
                        {formatRelativeDate(tx.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
