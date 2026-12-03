import { useEffect } from 'react';
import { Boxes, ExternalLink, FlaskConical, Workflow } from 'lucide-react';
import ArchitecturePipelineCard from '../components/dashboard/ArchitecturePipelineCard';
import RoadmapCard from '../components/dashboard/RoadmapCard';
import SystemHealthCard from '../components/dashboard/SystemHealthCard';
import StatusBadge from '../components/common/StatusBadge';
import { useSystemStore } from '../store/useSystemStore';

const BACKEND_DOCS_URL =
  import.meta.env.VITE_BACKEND_DOCS_URL || 'http://127.0.0.1:8000/docs';

export default function HomeDashboard({ onOpenEditor }) {
  const { health, roundTripMs, loading, error, lastCheckedAt, checkHealth } =
    useSystemStore();

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-semibold tracking-tight text-slate-50">
                  ADK Studio
                </h1>
                <StatusBadge variant="active">Phase 2 Visual Editor</StatusBadge>
              </div>
              <p className="text-xs text-slate-400">
                Visual Multi-Agent Workflow IDE &amp; Google ADK Code Generator
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {onOpenEditor && (
              <button
                type="button"
                onClick={onOpenEditor}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/25"
              >
                <Workflow className="h-3.5 w-3.5" />
                Open Workflow Editor
              </button>
            )}
            <a
              href={BACKEND_DOCS_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
            >
              FastAPI Swagger Docs
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <section className="rounded-xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/30 p-6">
          <div className="flex items-start gap-3">
            <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Research Platform Overview
              </h2>
              <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-slate-300">
                ADK Studio compiles both visual node graphs and Gemini-synthesized
                natural-language specifications into a single validated Workflow IR
                before generating standalone Google ADK Python applications. Phase 1
                establishes the monorepo structure, FastAPI health service, PostgreSQL
                Docker Compose configuration, and live frontend-to-backend integration.
              </p>
            </div>
          </div>
        </section>

        <SystemHealthCard
          health={health}
          roundTripMs={roundTripMs}
          loading={loading}
          error={error}
          lastCheckedAt={lastCheckedAt}
          onRefresh={checkHealth}
        />

        <ArchitecturePipelineCard />

        <RoadmapCard />
      </main>
    </div>
  );
}
