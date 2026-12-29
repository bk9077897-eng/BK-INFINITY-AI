import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Loader2, Shield } from 'lucide-react';
import { apiRequest, formatRelativeDate, setSessionToken } from '../lib/api.ts';
import type {
  AdminOverviewData,
  AdminUserRow,
  AppConfig,
  PlanId,
  PublicUser,
  TemplateRecord,
} from '../lib/types.ts';

interface AdminDashboardProps {
  user: PublicUser | null;
  config: AppConfig | null;
  onUserUpdate: (user: PublicUser) => void;
  onRequireAuth: () => void;
  onRefreshConfig: () => void;
}

export function AdminDashboard({
  user,
  config,
  onUserUpdate,
  onRequireAuth,
  onRefreshConfig,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<'analytics' | 'users' | 'moderation' | 'system'>('analytics');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Admin setup / claim form
  const [passcode, setPasscode] = useState('');
  const [claiming, setClaiming] = useState(false);

  // Credit adjustment form
  const [creditUserId, setCreditUserId] = useState('');
  const [creditDelta, setCreditDelta] = useState(100);
  const [creditReason, setCreditReason] = useState('Promotional studio grant');

  const isAdmin = user?.role === 'admin';

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const [ov, usr, tpl] = await Promise.all([
        apiRequest<AdminOverviewData>('/api/admin/overview'),
        apiRequest<{ users: AdminUserRow[] }>('/api/admin/users'),
        apiRequest<{ templates: TemplateRecord[] }>('/api/admin/templates'),
      ]);
      setOverview(ov);
      setUsers(usr.users);
      setTemplates(tpl.templates);
      if (usr.users.length > 0 && !creditUserId) {
        setCreditUserId(usr.users[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin console.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, creditUserId]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleClaimAdmin = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setClaiming(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{ token: string; user: PublicUser; message: string }>(
        '/api/admin/claim',
        {
          method: 'POST',
          body: JSON.stringify({ passcode }),
        }
      );
      setSessionToken(res.token);
      onUserUpdate(res.user);
      setPasscode('');
      setNotice(res.message);
      onRefreshConfig();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin verification failed.');
    } finally {
      setClaiming(false);
    }
  };

  const handleUpdateUser = async (
    targetId: string,
    patch: { role?: 'creator' | 'admin'; planId?: PlanId; suspended?: boolean }
  ) => {
    setError('');
    try {
      await apiRequest(`/api/admin/users/${targetId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'User update failed.');
    }
  };

  const handleAdjustCredits = async (e: FormEvent) => {
    e.preventDefault();
    if (!creditUserId) return;
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/admin/credits', {
        method: 'POST',
        body: JSON.stringify({
          userId: creditUserId,
          amount: Number(creditDelta),
          reason: creditReason.trim(),
        }),
      });
      setNotice('Credit adjustment recorded in user wallet ledger.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Credit adjustment failed.');
    }
  };

  const handleModerateTemplate = async (
    id: string,
    patch: { status?: 'pending' | 'approved' | 'rejected'; featured?: boolean }
  ) => {
    setError('');
    try {
      await apiRequest(`/api/admin/templates/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Moderation action failed.');
    }
  };

  if (!user) {
    return (
      <div className="bk-glass rounded-2xl p-12 text-center">
        <Shield className="mx-auto h-9 w-9 text-violet-400" />
        <h2 className="mt-4 font-display text-2xl font-semibold text-white">Admin Dashboard</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
          Sign in first, then verify your administrator passcode or complete first-run setup.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-6 rounded-xl bg-violet-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
        >
          Sign In
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    const needsSetup = config?.adminSetup.needsFirstRunSetup ?? false;
    return (
      <div className="mx-auto max-w-lg">
        <form onSubmit={handleClaimAdmin} className="bk-glass-elevated space-y-5 rounded-2xl p-7">
          <div>
            <p className="text-xs font-medium text-violet-300">Server-Verified Elevation</p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-white">
              {needsSetup ? 'First-Run Admin Setup' : 'Administrator Verification'}
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              {needsSetup
                ? 'Choose a strong administrator passcode (8+ characters). It will be hashed with scrypt on the server and lock further claims.'
                : 'Enter your administrator passcode to unlock user, credit, subscription, and template moderation controls.'}
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              {needsSetup ? 'New Admin Passcode' : 'Admin Passcode'}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full rounded-xl border border-violet-300/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-violet-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={claiming}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
          >
            {claiming && <Loader2 className="h-4 w-4 animate-spin" />}
            {needsSetup ? 'Claim Administrator Access' : 'Verify & Open Console'}
          </button>
        </form>
      </div>
    );
  }

  const maxModuleCount = overview
    ? Math.max(1, ...Object.values(overview.usageByModule))
    : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">Admin Dashboard</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Users, AI usage analytics, credit management, moderation, and external API monitoring
          </p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl bg-black/40 p-1">
          {[
            { id: 'analytics', label: 'Analytics' },
            { id: 'users', label: 'Users & Credits' },
            { id: 'moderation', label: 'Moderation' },
            { id: 'system', label: 'System' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === item.id ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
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

      {loading && !overview ? (
        <div className="p-8 text-sm text-zinc-400">Loading live metrics...</div>
      ) : null}

      {tab === 'analytics' && overview && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Registered Users', value: overview.metrics.totalUsers },
              { label: 'Active Subscribers', value: overview.metrics.activeSubscribers },
              { label: 'Total AI Generations', value: overview.metrics.totalGenerations },
              { label: 'Pending Templates', value: overview.metrics.pendingTemplates },
              { label: 'Saved Projects', value: overview.metrics.totalProjects },
              { label: 'Succeeded Runs', value: overview.metrics.succeededGenerations },
              { label: 'Credits Spent', value: overview.metrics.totalCreditsSpent },
              { label: 'Credits Refunded', value: overview.metrics.totalCreditsRefunded },
            ].map((stat) => (
              <div key={stat.label} className="bk-glass rounded-2xl p-5">
                <p className="text-xs text-zinc-400">{stat.label}</p>
                <p className="mt-1.5 font-display text-3xl font-semibold tabular-nums text-white">
                  {stat.value.toLocaleString()}
                </p>
              </div>
            ))}
          </div>

          <div className="bk-glass rounded-2xl p-6">
            <h3 className="font-display text-lg font-semibold text-white">AI Usage by Module</h3>
            <div className="mt-5 space-y-3.5">
              {Object.entries(overview.usageByModule).map(([mod, count]) => (
                <div key={mod}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="capitalize text-zinc-300">{mod}</span>
                    <span className="font-mono tabular-nums text-zinc-400">{count} runs</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-violet-500 transition-all"
                      style={{ width: `${Math.round((count / maxModuleCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bk-glass overflow-hidden rounded-2xl">
            <div className="border-b border-violet-300/10 px-5 py-4">
              <h3 className="font-display text-base font-semibold text-white">Recent Generation Logs</h3>
            </div>
            {overview.recentLogs.length === 0 ? (
              <p className="p-6 text-xs text-zinc-500">No generation requests logged yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-violet-300/10 text-zinc-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">User</th>
                      <th className="px-5 py-3 font-medium">Module</th>
                      <th className="px-5 py-3 font-medium">Model</th>
                      <th className="px-5 py-3 font-medium">Outcome</th>
                      <th className="px-5 py-3 text-right font-medium">Latency</th>
                      <th className="px-5 py-3 text-right font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-300/10">
                    {overview.recentLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-5 py-3 text-zinc-200">{log.userEmail}</td>
                        <td className="px-5 py-3 capitalize text-zinc-300">{log.type}</td>
                        <td className="px-5 py-3 font-mono text-zinc-400">{log.model}</td>
                        <td className={`px-5 py-3 font-medium ${log.status === 'succeeded' ? 'text-emerald-300' : 'text-rose-300'}`}>
                          {log.status === 'succeeded' ? 'Succeeded' : 'Failed (Refunded)'}
                        </td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-zinc-400">
                          {log.latencyMs}ms
                        </td>
                        <td className="px-5 py-3 text-right text-zinc-500 whitespace-nowrap">
                          {formatRelativeDate(log.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-6">
          <form onSubmit={handleAdjustCredits} className="bk-glass grid gap-3 rounded-2xl p-5 md:grid-cols-4">
            <select
              value={creditUserId}
              onChange={(e) => setCreditUserId(e.target.value)}
              className="rounded-xl border border-violet-300/15 bg-black/50 px-3 py-2 text-xs text-white"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.email} ({u.credits} cr)
                </option>
              ))}
            </select>
            <input
              type="number"
              value={creditDelta}
              onChange={(e) => setCreditDelta(Number(e.target.value))}
              placeholder="Amount (+ or -)"
              className="rounded-xl border border-violet-300/15 bg-black/50 px-3 py-2 font-mono text-xs tabular-nums text-white"
            />
            <input
              type="text"
              required
              minLength={3}
              value={creditReason}
              onChange={(e) => setCreditReason(e.target.value)}
              placeholder="Audit reason"
              className="rounded-xl border border-violet-300/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
            >
              Adjust Credits
            </button>
          </form>

          <div className="bk-glass overflow-x-auto rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-violet-300/10 text-zinc-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Account</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">Plan</th>
                  <th className="px-5 py-3 text-right font-medium">Credits</th>
                  <th className="px-5 py-3 text-right font-medium">Projects</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-300/10">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3">
                      <p className="font-medium text-white">{u.name}</p>
                      <p className="text-zinc-500">{u.email}</p>
                    </td>
                    <td className="px-5 py-3">
                      <select
                        value={u.role}
                        onChange={(e) => handleUpdateUser(u.id, { role: e.target.value as 'creator' | 'admin' })}
                        className="rounded-lg border border-violet-300/15 bg-black/50 px-2 py-1 text-xs text-white"
                      >
                        <option value="creator">creator</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="px-5 py-3">
                      <select
                        value={u.planId}
                        onChange={(e) => handleUpdateUser(u.id, { planId: e.target.value as PlanId })}
                        className="rounded-lg border border-violet-300/15 bg-black/50 px-2 py-1 text-xs text-white"
                      >
                        <option value="free">Starter Free</option>
                        <option value="pro">Creator Pro</option>
                        <option value="studio">Infinity Studio</option>
                      </select>
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-zinc-200">
                      {u.credits.toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-zinc-400">
                      {u.projectCount}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleUpdateUser(u.id, { suspended: !u.suspended })}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                          u.suspended
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {u.suspended ? 'Restore' : 'Suspend'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'moderation' && (
        <div className="bk-glass overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-violet-300/10 text-zinc-500">
              <tr>
                <th className="px-5 py-3 font-medium">Template</th>
                <th className="px-5 py-3 font-medium">Author</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Price</th>
                <th className="px-5 py-3 text-right font-medium">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-300/10">
              {templates.map((t) => (
                <tr key={t.id}>
                  <td className="px-5 py-3">
                    <p className="font-medium text-white">{t.title}</p>
                    <p className="text-zinc-500">{t.category} · {t.type}</p>
                  </td>
                  <td className="px-5 py-3 text-zinc-300">{t.authorName}</td>
                  <td className="px-5 py-3 capitalize text-zinc-300">{t.status}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-zinc-300">
                    {t.priceCredits} cr
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleModerateTemplate(t.id, { status: 'approved' })}
                        className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-emerald-300 hover:bg-emerald-500/25"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModerateTemplate(t.id, { status: 'rejected' })}
                        className="rounded-lg bg-rose-500/15 px-2.5 py-1 text-rose-300 hover:bg-rose-500/25"
                      >
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'system' && overview && (
        <div className="bk-glass rounded-2xl p-6">
          <h3 className="font-display text-lg font-semibold text-white">External Integration Checklist</h3>
          <p className="mt-1 text-xs text-zinc-400">
            Clear breakdown of live integrations and services requiring external production credentials.
          </p>
          <div className="mt-5 divide-y divide-violet-300/10 text-sm">
            {[
              {
                name: 'Gemini API Key (Text / Prompt / Character)',
                state: overview.providers.geminiKeyConfigured ? 'Configured' : 'Missing Key',
                note: overview.providers.textModel,
              },
              {
                name: 'Gemini Image & Video Models',
                state: 'Requires billing-enabled API key',
                note: `${overview.providers.standardImageModel} · ${overview.providers.proImageModel} · ${overview.providers.videoModel}`,
              },
              {
                name: 'Payment Verification (Stripe / Razorpay)',
                state: overview.providers.stripeConfigured ? 'Live key detected' : 'Preview sandbox mode',
                note: 'Connect STRIPE_SECRET_KEY & STRIPE_WEBHOOK_SECRET for live billing',
              },
              {
                name: 'Standalone Supabase Migration',
                state: overview.providers.supabaseConfigured ? 'Env configured' : 'Blueprint ready',
                note: 'See Blueprints > Supabase SQL & RLS',
              },
            ].map((row) => (
              <div key={row.name} className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium text-white">{row.name}</p>
                  <p className="text-xs text-zinc-500">{row.note}</p>
                </div>
                <span className="font-mono text-xs text-violet-300">{row.state}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
