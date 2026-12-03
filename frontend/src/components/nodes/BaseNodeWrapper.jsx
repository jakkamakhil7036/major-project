import { Copy, Trash2, AlertCircle, AlertTriangle } from 'lucide-react';
import { useWorkflowStore } from '../../store/workflowStore';

const ACCENT_STYLES = {
  sky: {
    border: 'border-sky-500/40',
    selectedBorder: 'border-sky-400 ring-2 ring-sky-400/30 shadow-lg shadow-sky-950/50',
    iconBox: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    badge: 'bg-sky-500/10 text-sky-300 border-sky-500/25',
  },
  amber: {
    border: 'border-amber-500/40',
    selectedBorder: 'border-amber-400 ring-2 ring-amber-400/30 shadow-lg shadow-amber-950/50',
    iconBox: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    badge: 'bg-amber-500/10 text-amber-300 border-amber-500/25',
  },
  violet: {
    border: 'border-violet-500/40',
    selectedBorder: 'border-violet-400 ring-2 ring-violet-400/30 shadow-lg shadow-violet-950/50',
    iconBox: 'bg-violet-500/15 text-violet-400 border-violet-500/30',
    badge: 'bg-violet-500/10 text-violet-300 border-violet-500/25',
  },
  emerald: {
    border: 'border-emerald-500/40',
    selectedBorder: 'border-emerald-400 ring-2 ring-emerald-400/30 shadow-lg shadow-emerald-950/50',
    iconBox: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    badge: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25',
  },
  rose: {
    border: 'border-rose-500/40',
    selectedBorder: 'border-rose-400 ring-2 ring-rose-400/30 shadow-lg shadow-rose-950/50',
    iconBox: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    badge: 'bg-rose-500/10 text-rose-300 border-rose-500/25',
  },
};

export default function BaseNodeWrapper({
  id,
  selected,
  accent = 'sky',
  icon: Icon,
  title,
  subtitle,
  typeLabel,
  children,
}) {
  const edges = useWorkflowStore((s) => s.edges);
  const validationResults = useWorkflowStore((s) => s.validationResults);
  const duplicateNode = useWorkflowStore((s) => s.duplicateNode);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);

  const incomingCount = edges.filter((e) => e.target === id).length;
  const outgoingCount = edges.filter((e) => e.source === id).length;
  const isConnected = incomingCount > 0 || outgoingCount > 0;

  const issues = validationResults?.nodeIssues?.[id];
  const errorCount = issues?.errors?.length || 0;
  const warningCount = issues?.warnings?.length || 0;

  const palette = ACCENT_STYLES[accent] || ACCENT_STYLES.sky;
  const borderClass = selected ? palette.selectedBorder : `${palette.border} hover:border-slate-500`;

  return (
    <div
      className={`group relative w-64 rounded-xl border bg-slate-900/95 text-slate-100 shadow-md transition ${borderClass}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-800/90 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${palette.iconBox}`}
          >
            {Icon && <Icon className="h-4 w-4" />}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-slate-100">
              {title || 'Untitled Node'}
            </div>
            <div className="truncate text-[10px] font-mono uppercase tracking-wide text-slate-400">
              {typeLabel}
            </div>
          </div>
        </div>

        {/* Quick actions visible on hover or selection */}
        <div
          className={`flex items-center gap-1 transition group-hover:opacity-100 group-focus-within:opacity-100 ${
            selected ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <button
            type="button"
            title="Duplicate node"
            onClick={(e) => {
              e.stopPropagation();
              duplicateNode(id);
            }}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <Copy className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Delete node"
            onClick={(e) => {
              e.stopPropagation();
              deleteNode(id);
            }}
            className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="space-y-2 px-3 py-2.5">
        {subtitle && (
          <p className="line-clamp-2 text-[11px] leading-snug text-slate-400">
            {subtitle}
          </p>
        )}
        {children}
      </div>

      {/* Footer: connection status & validation badges */}
      <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 px-3 py-1.5 text-[10px]">
        <span
          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium ${
            isConnected
              ? 'bg-emerald-500/10 text-emerald-300'
              : 'bg-slate-800 text-slate-400'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isConnected ? 'bg-emerald-400' : 'bg-slate-500'
            }`}
          />
          {isConnected ? `In ${incomingCount} • Out ${outgoingCount}` : 'Unconnected'}
        </span>

        <div className="flex items-center gap-1.5">
          {errorCount > 0 && (
            <span
              title={issues.errors.map((e) => e.message).join('\n')}
              className="inline-flex items-center gap-1 rounded bg-rose-500/15 px-1.5 py-0.5 font-medium text-rose-300"
            >
              <AlertCircle className="h-3 w-3" />
              {errorCount}
            </span>
          )}
          {warningCount > 0 && (
            <span
              title={issues.warnings.map((w) => w.message).join('\n')}
              className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 font-medium text-amber-300"
            >
              <AlertTriangle className="h-3 w-3" />
              {warningCount}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
