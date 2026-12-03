import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Terminal,
  Trash2,
} from 'lucide-react';
import { useWorkflowStore } from '../../store/workflowStore';

export default function BottomPanel({
  activeTab,
  onChangeTab,
  collapsed,
  onToggleCollapse,
}) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const workflowName = useWorkflowStore((s) => s.workflowName);
  const workflowMetadata = useWorkflowStore((s) => s.workflowMetadata);
  const validationResults = useWorkflowStore((s) => s.validationResults);
  const consoleLogs = useWorkflowStore((s) => s.consoleLogs);
  const clearConsole = useWorkflowStore((s) => s.clearConsole);
  const selectNode = useWorkflowStore((s) => s.selectNode);

  const errorCount = validationResults?.errors?.length || 0;
  const warningCount = validationResults?.warnings?.length || 0;

  const categoryCounts = nodes.reduce((acc, node) => {
    const cat = node.data?.category || 'other';
    acc[cat] = (acc[cat] || 0) + 1;
    return acc;
  }, {});

  return (
    <section
      className={`flex flex-col border-t border-slate-800 bg-slate-950 transition-all ${
        collapsed ? 'h-9' : 'h-48'
      }`}
    >
      {/* Tab Header */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-slate-800 px-3">
        <div className="flex items-center gap-1 text-xs">
          <button
            type="button"
            onClick={() => {
              onChangeTab('validation');
              if (collapsed) onToggleCollapse();
            }}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition ${
              activeTab === 'validation'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            Validation
            {validationResults && (
              <span className="ml-1 flex items-center gap-1 text-[10px]">
                {errorCount > 0 && (
                  <span className="rounded bg-rose-500/20 px-1.5 text-rose-300">
                    {errorCount} err
                  </span>
                )}
                {warningCount > 0 && (
                  <span className="rounded bg-amber-500/20 px-1.5 text-amber-300">
                    {warningCount} warn
                  </span>
                )}
                {errorCount === 0 && warningCount === 0 && (
                  <span className="rounded bg-emerald-500/20 px-1.5 text-emerald-300">
                    OK
                  </span>
                )}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onChangeTab('console');
              if (collapsed) onToggleCollapse();
            }}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition ${
              activeTab === 'console'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="h-3.5 w-3.5 text-sky-400" />
            Console
            <span className="rounded bg-slate-800 px-1.5 text-[10px] text-slate-400">
              {consoleLogs.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onChangeTab('info');
              if (collapsed) onToggleCollapse();
            }}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition ${
              activeTab === 'info'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Info className="h-3.5 w-3.5 text-indigo-400" />
            Workflow Information
          </button>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'console' && !collapsed && (
            <button
              type="button"
              onClick={clearConsole}
              title="Clear console"
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand panel' : 'Collapse panel'}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            {collapsed ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Panel Body */}
      {!collapsed && (
        <div className="flex-1 overflow-y-auto p-3 text-xs">
          {activeTab === 'validation' && (
            <div className="space-y-2">
              {!validationResults ? (
                <p className="text-slate-400">
                  Click <span className="font-medium text-emerald-300">Validate</span>{' '}
                  in the top toolbar to run preliminary graph &amp; node configuration
                  checks. (Full backend compiler validation arrives in Phase 4.)
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-800 bg-slate-900/70 px-3 py-1.5">
                    <span
                      className={`font-medium ${
                        validationResults.valid ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {validationResults.valid
                        ? 'Preliminary checks passed'
                        : 'Validation errors found'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Checked at{' '}
                      {new Date(validationResults.checkedAt).toLocaleTimeString()}
                    </span>
                  </div>

                  {validationResults.errors.map((err, idx) => (
                    <button
                      key={`err_${idx}`}
                      type="button"
                      onClick={() => err.nodeId && selectNode(err.nodeId)}
                      className="flex w-full items-start gap-2 rounded-md border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-left text-rose-200 transition hover:bg-rose-500/15"
                    >
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                      <div>
                        <span className="font-mono text-[10px] text-rose-300">
                          [{err.code}]
                        </span>{' '}
                        {err.message}
                      </div>
                    </button>
                  ))}

                  {validationResults.warnings.map((warn, idx) => (
                    <button
                      key={`warn_${idx}`}
                      type="button"
                      onClick={() => warn.nodeId && selectNode(warn.nodeId)}
                      className="flex w-full items-start gap-2 rounded-md border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-left text-amber-200 transition hover:bg-amber-500/15"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <div>
                        <span className="font-mono text-[10px] text-amber-300">
                          [{warn.code}]
                        </span>{' '}
                        {warn.message}
                      </div>
                    </button>
                  ))}

                  {validationResults.errors.length === 0 &&
                    validationResults.warnings.length === 0 && (
                      <div className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-emerald-200">
                        All nodes, edges, and required configurations look valid.
                      </div>
                    )}
                </>
              )}
            </div>
          )}

          {activeTab === 'console' && (
            <div className="space-y-1 font-mono text-[11px]">
              {consoleLogs.map((entry) => {
                const colorClass =
                  entry.level === 'error'
                    ? 'text-rose-300'
                    : entry.level === 'warn'
                      ? 'text-amber-300'
                      : entry.level === 'success'
                        ? 'text-emerald-300'
                        : 'text-slate-300';
                return (
                  <div key={entry.id} className="flex items-start gap-2">
                    <span className="shrink-0 text-slate-500">
                      [{new Date(entry.timestamp).toLocaleTimeString()}]
                    </span>
                    <span className={colorClass}>{entry.message}</span>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'info' && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                <div className="text-[11px] text-slate-400">Workflow Name</div>
                <div className="mt-1 truncate font-medium text-slate-100">
                  {workflowName}
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-500">
                  ID: {workflowMetadata.id}
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                <div className="text-[11px] text-slate-400">Graph Size</div>
                <div className="mt-1 font-mono text-slate-100">
                  {nodes.length} nodes • {edges.length} edges
                </div>
                <div className="mt-1 text-[10px] text-slate-500">
                  Agents: {categoryCounts.agent || 0} | Tools:{' '}
                  {categoryCounts.tool || 0} | Control: {categoryCounts.control || 0} |
                  Data: {categoryCounts.data || 0}
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                <div className="text-[11px] text-slate-400">Draft Persistence</div>
                <div className="mt-1 text-slate-200">
                  {workflowMetadata.lastSavedAt
                    ? `Saved ${new Date(workflowMetadata.lastSavedAt).toLocaleTimeString()}`
                    : 'Not saved yet'}
                </div>
                <div className="mt-1 text-[10px] text-slate-500">
                  Storage: Browser localStorage (DB sync in Phase 3)
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                <div className="text-[11px] text-slate-400">Schema &amp; Source</div>
                <div className="mt-1 font-mono text-slate-200">
                  IR v{workflowMetadata.schemaVersion}
                </div>
                <div className="mt-1 text-[10px] text-slate-500">
                  Authoring mode: {workflowMetadata.source}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
