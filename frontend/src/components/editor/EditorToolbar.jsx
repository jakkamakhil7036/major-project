import {
  Activity,
  Boxes,
  CheckCircle2,
  Download,
  FilePlus2,
  Maximize2,
  Redo2,
  Save,
  Sparkles,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import StatusBadge from '../common/StatusBadge';

export default function EditorToolbar({
  activeView,
  onChangeView,
  workflowName,
  onChangeWorkflowName,
  isDirty,
  lastSavedAt,
  canUndo,
  canRedo,
  onNewWorkflow,
  onLoadSample,
  onSaveDraft,
  onUndo,
  onRedo,
  onZoomIn,
  onZoomOut,
  onFitView,
  onValidate,
  backendHealth,
  backendError,
}) {
  const apiOnline = Boolean(backendHealth) && !backendError;
  const dbOnline = backendHealth?.database?.status === 'connected';

  const backendBadgeVariant = !apiOnline ? 'error' : dbOnline ? 'success' : 'warning';
  const backendBadgeText = !apiOnline
    ? 'Backend Offline'
    : dbOnline
      ? 'API & DB Online'
      : 'API Online (DB Down)';

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-4 py-2.5">
      {/* Left: Brand, View Switcher, Workflow Name */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
            <Boxes className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-100">
            ADK Studio
          </span>
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex items-center rounded-lg border border-slate-800 bg-slate-900 p-0.5 text-xs"
        >
          <button
            type="button"
            onClick={() => onChangeView('editor')}
            className={`rounded-md px-2.5 py-1 font-medium transition ${
              activeView === 'editor'
                ? 'bg-sky-500/20 text-sky-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Workflow Editor
          </button>
          <button
            type="button"
            onClick={() => onChangeView('dashboard')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
              activeView === 'dashboard'
                ? 'bg-sky-500/20 text-sky-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="h-3 w-3" />
            System Overview
          </button>
        </nav>

        <div className="h-5 w-px bg-slate-800" />

        <div className="flex items-center gap-2">
          <input
            type="text"
            aria-label="Workflow name"
            value={workflowName}
            onChange={(e) => onChangeWorkflowName(e.target.value)}
            placeholder="Workflow name..."
            className="w-48 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-100 outline-none transition focus:border-sky-500"
          />
          {isDirty ? (
            <span className="text-[11px] text-amber-400" title="Unsaved local changes">
              • Unsaved
            </span>
          ) : lastSavedAt ? (
            <span
              className="text-[11px] text-emerald-400"
              title={`Last saved ${new Date(lastSavedAt).toLocaleTimeString()}`}
            >
              Saved
            </span>
          ) : null}
        </div>
      </div>

      {/* Right: Editor Actions & Backend Status */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onNewWorkflow}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-700 hover:bg-slate-800"
        >
          <FilePlus2 className="h-3.5 w-3.5 text-slate-400" />
          New
        </button>

        <button
          type="button"
          onClick={onLoadSample}
          className="inline-flex items-center gap-1.5 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-medium text-indigo-300 transition hover:bg-indigo-500/20"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Load Sample Workflow
        </button>

        <button
          type="button"
          onClick={onSaveDraft}
          className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/30 bg-sky-500/15 px-2.5 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/25"
        >
          <Save className="h-3.5 w-3.5" />
          Save
        </button>

        <div className="mx-1 h-5 w-px bg-slate-800" />

        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Undo2 className="h-3.5 w-3.5" />
          Undo
        </button>

        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
          className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Redo2 className="h-3.5 w-3.5" />
          Redo
        </button>

        <div className="mx-1 h-5 w-px bg-slate-800" />

        <button
          type="button"
          onClick={onZoomOut}
          title="Zoom out"
          className="rounded-md border border-slate-800 bg-slate-900 p-1.5 text-slate-300 transition hover:bg-slate-800"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onZoomIn}
          title="Zoom in"
          className="rounded-md border border-slate-800 bg-slate-900 p-1.5 text-slate-300 transition hover:bg-slate-800"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onFitView}
          title="Fit canvas"
          className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 transition hover:bg-slate-800"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          Fit
        </button>

        <div className="mx-1 h-5 w-px bg-slate-800" />

        <button
          type="button"
          onClick={onValidate}
          className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Validate
        </button>

        <button
          type="button"
          disabled
          title="Code generation & ZIP export will be enabled in Phase 6"
          className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900/60 px-2.5 py-1.5 text-xs font-medium text-slate-500"
        >
          <Download className="h-3.5 w-3.5" />
          Export (Phase 6)
        </button>

        <button
          type="button"
          onClick={() => onChangeView('dashboard')}
          title="Open System Overview to inspect backend health"
          className="ml-1"
        >
          <StatusBadge variant={backendBadgeVariant}>{backendBadgeText}</StatusBadge>
        </button>
      </div>
    </header>
  );
}
