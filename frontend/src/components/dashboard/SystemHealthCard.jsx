import { Activity, Database, RefreshCw, Server } from 'lucide-react';
import StatusBadge from '../common/StatusBadge';

export default function SystemHealthCard({
  health,
  roundTripMs,
  loading,
  error,
  lastCheckedAt,
  onRefresh,
}) {
  const apiConnected = Boolean(health) && !error;
  const dbConnected = health?.database?.status === 'connected';

  const overallVariant = !apiConnected
    ? 'error'
    : dbConnected
      ? 'success'
      : 'warning';

  const overallLabel = !apiConnected
    ? 'Backend Offline'
    : dbConnected
      ? 'All Systems Connected'
      : 'API Online • DB Unreachable';

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-sky-500/20 bg-sky-500/10 text-sky-400">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Live System Connectivity
            </h2>
            <p className="text-xs text-slate-400">
              Real-time check against FastAPI <code>/api/v1/health</code> and MongoDB
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <StatusBadge variant={overallVariant}>{overallLabel}</StatusBadge>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Checking...' : 'Refresh Health Check'}
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <span className="font-semibold">Connection Error:</span> {error}
        </div>
      )}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <Server className="h-4 w-4 text-sky-400" />
              FastAPI Backend
            </div>
            <StatusBadge variant={apiConnected ? 'success' : 'error'}>
              {apiConnected ? 'Connected' : 'Unreachable'}
            </StatusBadge>
          </div>
          <dl className="mt-3 space-y-1.5 text-xs text-slate-400">
            <div className="flex justify-between">
              <dt>Service</dt>
              <dd className="font-mono text-slate-200">{health?.service || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Version / Env</dt>
              <dd className="font-mono text-slate-200">
                {health ? `${health.version} (${health.environment})` : '—'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>HTTP Round-Trip</dt>
              <dd className="font-mono text-slate-200">
                {roundTripMs !== null ? `${roundTripMs} ms` : '—'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <Database className="h-4 w-4 text-indigo-400" />
              MongoDB Database
            </div>
            <StatusBadge
              variant={
                !apiConnected ? 'neutral' : dbConnected ? 'success' : 'warning'
              }
            >
              {!apiConnected
                ? 'Unknown'
                : dbConnected
                  ? 'Connected'
                  : 'Unreachable'}
            </StatusBadge>
          </div>
          <dl className="mt-3 space-y-1.5 text-xs text-slate-400">
            <div className="flex justify-between">
              <dt>Engine / Database</dt>
              <dd className="font-mono text-slate-200">
                {health?.database
                  ? `${health.database.dialect}${health.database.database_name ? ` (${health.database.database_name})` : ''}`
                  : '—'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>Query Latency</dt>
              <dd className="font-mono text-slate-200">
                {health?.database ? `${health.database.latency_ms} ms` : '—'}
              </dd>
            </div>
            <div className="pt-1 text-[11px] text-slate-400">
              <span className="text-slate-500">Detail: </span>
              <span className="font-mono text-slate-300">
                {health?.database?.detail || 'Waiting for backend response'}
              </span>
            </div>
          </dl>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>
          Last checked:{' '}
          {lastCheckedAt ? new Date(lastCheckedAt).toLocaleTimeString() : 'Not yet'}
        </span>
        <span className="font-mono">Endpoint: GET /api/v1/health</span>
      </div>
    </section>
  );
}
