import { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { api, ApiError } from '../lib/api.ts';

interface AdminDashboardProps {
  onLaunchSite: (slug: string) => void;
}

export function AdminDashboard({ onLaunchSite }: AdminDashboardProps) {
  const { user, adminClaimed, openAuthModal } = useAuth();
  const [data, setData] = useState<Awaited<ReturnType<typeof api.getAdminOverview>> | null>(null);
  const [tab, setTab] = useState<'tracker' | 'instances' | 'moderation' | 'audit'>('tracker');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!user || user.platformRole !== 'admin') return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAdminOverview();
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load admin console.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [user]);

  const handleModeration = async (reportId: string, status: 'resolved' | 'dismissed') => {
    try {
      await api.triageModeration(reportId, status);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update moderation report.');
    }
  };

  if (!user || user.platformRole !== 'admin') {
    return (
      <main className="max-w-[960px] mx-auto px-4 sm:px-6 py-14">
        <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center space-y-4">
          <ShieldAlert className="w-8 h-8 text-blue-700 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-slate-900">Admin & Operations Center</h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            {adminClaimed
              ? 'This console is protected by server-side administrator RBAC. Sign in with your platform administrator credentials to view audit logs, moderation reports, and instance controls.'
              : 'No platform administrator has been claimed yet. Claim the initial administrator account to unlock platform operations, moderation triage, and audit logs.'}
          </p>
          <button
            type="button"
            onClick={() => openAuthModal(adminClaimed ? 'login' : 'admin')}
            className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            {adminClaimed ? 'Sign In as Admin' : 'Claim Initial Admin Account'}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">Admin & Operations Center</h1>
          <p className="text-sm text-slate-600 mt-1">
            Platform telemetry, multi-tenant instance governance, moderation queue, audit trail, and 60-category implementation tracker.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
        >
          Refresh Telemetry
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700" role="alert">
          {error}
        </div>
      )}

      {loading || !data ? (
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      ) : (
        <>
          {/* Metrics */}
          <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="font-mono text-xl font-semibold text-slate-900 tabular-nums">{data.metrics.totalCategories}</div>
              <div className="text-xs text-slate-600 mt-0.5">Categories Verified</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="font-mono text-xl font-semibold text-slate-900 tabular-nums">{data.metrics.totalInstances}</div>
              <div className="text-xs text-slate-600 mt-0.5">Active Websites</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="font-mono text-xl font-semibold text-slate-900 tabular-nums">{data.metrics.ordersProcessed}</div>
              <div className="text-xs text-slate-600 mt-0.5">Commerce Orders</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="font-mono text-xl font-semibold text-slate-900 tabular-nums">{data.metrics.bookingsConfirmed}</div>
              <div className="text-xs text-slate-600 mt-0.5">Bookings Tracked</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="font-mono text-xl font-semibold text-slate-900 tabular-nums">{data.metrics.openModerationReports}</div>
              <div className="text-xs text-slate-600 mt-0.5">Open Mod Reports</div>
            </div>
          </section>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit overflow-x-auto">
            {(
              [
                ['tracker', '60-Category Tracker'],
                ['instances', `Instances (${data.instances.length})`],
                ['moderation', `Moderation (${data.moderationReports.length})`],
                ['audit', `Audit Logs (${data.auditLogs.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  tab === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          {tab === 'tracker' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-3 px-4 font-semibold">ID</th>
                      <th className="py-3 px-4 font-semibold">Category</th>
                      <th className="py-3 px-4 font-semibold">Group</th>
                      <th className="py-3 px-4 font-semibold">Complexity</th>
                      <th className="py-3 px-4 font-semibold">Engine</th>
                      <th className="py-3 px-4 font-semibold text-right">Subtypes</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Demo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.progressTracker.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-mono text-slate-500 tabular-nums">{row.id}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{row.name}</td>
                        <td className="py-2.5 px-4 text-slate-600">{row.group}</td>
                        <td className="py-2.5 px-4 capitalize text-slate-700">{row.complexity}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-700">{row.engineMode}</td>
                        <td className="py-2.5 px-4 font-mono text-right tabular-nums">{row.subtypesCount}</td>
                        <td className="py-2.5 px-4 font-semibold text-emerald-700 capitalize">{row.status}</td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onLaunchSite(row.demoSlug)}
                            className="text-blue-700 font-semibold hover:underline cursor-pointer"
                          >
                            Launch
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'instances' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-3 px-4 font-semibold">Slug</th>
                      <th className="py-3 px-4 font-semibold">Name</th>
                      <th className="py-3 px-4 font-semibold">Category</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.instances.map((inst) => (
                      <tr key={inst.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-mono text-slate-600">{inst.slug}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{inst.name}</td>
                        <td className="py-2.5 px-4 text-slate-600">{inst.categorySlug}</td>
                        <td className="py-2.5 px-4 capitalize font-medium text-slate-800">{inst.status}</td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onLaunchSite(inst.slug)}
                            className="text-blue-700 font-semibold hover:underline cursor-pointer"
                          >
                            Open Site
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
            <div className="space-y-3">
              {data.moderationReports.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
                  No community moderation reports queued. Reports filed inside any community website appear here.
                </div>
              ) : (
                data.moderationReports.map((rpt) => (
                  <div key={rpt.id} className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs text-slate-500">
                        Reporter: {rpt.reporterName} · Status: <span className="font-semibold text-slate-900">{rpt.status}</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900">{rpt.postTitle}</div>
                      <p className="text-xs text-slate-600">{rpt.reason}</p>
                    </div>
                    {rpt.status === 'open' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleModeration(rpt.id, 'resolved')}
                          className="px-3 py-1.5 bg-emerald-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleModeration(rpt.id, 'dismissed')}
                          className="px-3 py-1.5 bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'audit' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-3 px-4 font-semibold">Timestamp</th>
                      <th className="py-3 px-4 font-semibold">Actor</th>
                      <th className="py-3 px-4 font-semibold">Action</th>
                      <th className="py-3 px-4 font-semibold">Summary</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{log.actorEmail}</td>
                        <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">{log.action}</td>
                        <td className="py-2.5 px-4 text-slate-600">{log.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}
