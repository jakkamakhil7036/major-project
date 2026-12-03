import { Layers } from 'lucide-react';
import StatusBadge from '../common/StatusBadge';

const MILESTONES = [
  { phase: 'Phase 1', title: 'Project Structure, Architecture & Foundation', status: 'Done' },
  { phase: 'Phase 2', title: 'Visual Workflow Editor & Custom Nodes', status: 'Done' },
  { phase: 'Phase 3', title: 'Workflow IR, MongoDB Integration & CRUD API', status: 'Active' },
  { phase: 'Phase 4', title: 'Graph, Agent, Tool & Preflight Validation', status: 'Planned' },
  { phase: 'Phase 5', title: 'Gemini Natural-Language Workflow Generator', status: 'Planned' },
  { phase: 'Phase 6', title: 'Google ADK Code Generation & ZIP Export', status: 'Planned' },
  { phase: 'Phase 7–9', title: 'Local CLI, Isolated Cloud Execution & SSE Monitoring', status: 'Planned' },
  { phase: 'Phase 10–12', title: 'Templates, Research Evaluation & Cloud Deployment', status: 'Planned' },
];

export default function RoadmapCard() {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
          <Layers className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Incremental Engineering Roadmap
          </h2>
          <p className="text-xs text-slate-400">
            Each milestone is implemented, tested, and verified before proceeding.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MILESTONES.map((item) => (
          <div
            key={item.phase}
            className="flex flex-col justify-between rounded-lg border border-slate-800 bg-slate-950/60 p-3.5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-slate-400">{item.phase}</span>
                <StatusBadge
                  variant={
                    item.status === 'Done'
                      ? 'success'
                      : item.status === 'Active'
                        ? 'active'
                        : 'neutral'
                  }
                >
                  {item.status}
                </StatusBadge>
              </div>
              <p className="mt-2 text-xs font-medium leading-relaxed text-slate-200">
                {item.title}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
